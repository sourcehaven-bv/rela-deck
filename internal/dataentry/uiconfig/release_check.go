package uiconfig

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"

	"gopkg.in/yaml.v3"
)

func distinct(kind string, values ...string) error {
	seen := map[string]bool{}
	for _, v := range values {
		if strings.TrimSpace(v) == "" || seen[v] {
			return fmt.Errorf("missing or duplicate %s %q", kind, v)
		}
		seen[v] = true
	}
	return nil
}

func (r Release) validate() error {
	v := r.Versions
	if r.Page == "" || v.Number == "" {
		return errors.New("page and versions.number are required")
	}
	if err := distinct("version face", v.Draft, v.Review, v.Approved); err != nil {
		return err
	}
	if err := distinct("copy", v.Snapshot, v.Approve); err != nil {
		return err
	}
	if v.ApproveWithoutReview != "" {
		if r.Review == nil {
			return errors.New("approve_without_review needs a review tab")
		}
		if err := distinct("copy", v.Snapshot, v.Approve, v.ApproveWithoutReview); err != nil {
			return err
		}
	}
	var tabs []string
	if v.Tab != "" {
		tabs = append(tabs, v.Tab)
	}
	if r.Editor != "" {
		tabs = append(tabs, r.Editor)
	}
	if q := r.Review; q != nil {
		if err := q.validate(); err != nil {
			return err
		}
		tabs = append(tabs, q.Tab)
	}
	return r.validateTabs(tabs)
}

func (r Release) validateTabs(tabs []string) error {
	v := r.Versions
	var destinations []string
	bindings := map[string]PublicationRelation{}
	for tab, p := range r.Publications {
		tabs = append(tabs, tab)
		destinations = append(destinations, p.Prefix)
		if len(p.Relations) > 0 && (v.Dependencies == "" || v.Dependencies == v.Number) {
			return errors.New("publication relations require a separate versions.dependencies property")
		}
		for _, link := range p.Relations {
			if prev, ok := bindings[link.Relation]; ok && (prev.World != link.World || prev.Target != link.Target ||
				prev.Face != link.Face || prev.Available != link.Available) {

				return fmt.Errorf("inconsistent target for %s", link.Relation)
			}
			bindings[link.Relation] = link
		}
		for _, field := range p.Fields {
			if v.Dependencies != "" && field.Property == v.Dependencies {
				return errors.New("cannot publish raw dependencies")
			}
		}
		if err := p.validate(); err != nil {
			return fmt.Errorf("publications.%s: %w", tab, err)
		}
	}
	if len(tabs) == 0 {
		return errors.New("configure an editor, review or publication tab")
	}
	return errors.Join(distinct("tab", tabs...), distinct("publication prefix", destinations...))
}

func (q ReviewBinding) validate() error {
	if q.Requests == "" || q.Relation == "" || q.Recipients == "" || q.Initial == "" || q.Prefix == "" || len(q.Decisions) == 0 || len(q.Steps) == 0 {
		return errors.New("review needs requests, relation, recipients, prefix, initial, decisions and steps")
	}
	states := []string{q.Initial}
	for _, d := range q.Decisions {
		if d.Label == "" || d.Status == "" {
			return errors.New("each decision needs label and status")
		}
		states = append(states, d.Value)
	}
	var phases []string
	for _, s := range q.Steps {
		known := slices.Contains([]string{"draft", "created", "review", "approved"}, s.When)
		decision := strings.HasPrefix(s.When, "decision:") && slices.Contains(states, strings.TrimPrefix(s.When, "decision:"))
		if s.Label == "" || !known && !decision {
			return fmt.Errorf("invalid review step %q or missing label", s.When)
		}
		phases = append(phases, s.When)
	}
	return errors.Join(distinct("step", phases...), distinct("decision", states...), distinct("request property", q.Record, q.Number, q.Recipient, q.Name, q.Subject, q.Message, q.Deadline, q.State), distinct("recipient property", q.Display, q.Invitable))
}

func (p PublicationBinding) validate() error {
	if (p.Receipt == "") != (p.Delivery == "") {
		return errors.New("delivery and receipt must be configured together")
	}
	if (p.Inbox == "") != (p.ImpactWorld == "") {
		return errors.New("inbox and impact_world must be configured together")
	}

	if p.Entity == "" || p.World == "" || p.Relation == "" || p.Title == "" || p.Online == "" || len(p.Fields) == 0 {
		return errors.New("entity, world, relation, title, online and an explicit field list are required")
	}
	var relations []string
	for _, link := range p.Relations {
		if err := link.validate(); err != nil {
			return fmt.Errorf("relations.%s: %w", link.Relation, err)
		}
		relations = append(relations, link.Relation)
	}
	if err := distinct("relation", relations...); err != nil {
		return err
	}
	var names []string
	for _, f := range p.Fields {
		names = append(names, f.Property)
	}
	return errors.Join(distinct("field", names...), distinct("publication face", p.Selection, p.Published), distinct("copy", p.Publish, p.Withdraw), distinct("publication property", p.State, p.Record, p.Number, p.Payload))
}

type releaseApp struct {
	Forms map[string]struct {
		Type string `yaml:"entity_type"`
	}
	UI struct {
		Deck struct {
			Entities map[string]struct{ Release yaml.Node } `yaml:"entity_pages"`
		}
	}
	Pages map[string]struct {
		Type string `yaml:"entity_type"`
		Tabs []struct {
			ID     string
			Detail bool
		}
	}
}

type releaseSchema struct {
	Entities map[string]struct {
		Properties map[string]yaml.Node
		Faces      map[string]yaml.Node
	}
	Relations map[string]struct {
		From, To []string
		Scope    string
	}
	Worlds map[string]yaml.Node
	Copies map[string]struct {
		Guard struct {
			Permission  string
			Validations []string
		}
		From, To  string
		Relations map[string]string
		Snapshot  *struct {
			Sequence, Stage string
			Projection      *struct {
				Source, Record, Prefix, Number, Payload, Baseline string
				Fields                                            []PublicationField
				Links                                             []struct {
					Relation, Target, Face, Available string
					OnUnavailable                     string `yaml:"on_unavailable"`
					Fields                            []RelatedField
				}
			}
		}
	}
}

// CheckReleaseProject checks file-based release bindings before server startup.
// The regular UI validator also checks the shape when configuration is reloaded.
func CheckReleaseProject(_ context.Context, dir string) error {
	data, err := os.ReadFile(filepath.Join(dir, "app.yaml"))
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if !bytes.Contains(data, []byte("entity_pages")) {
		return nil
	}
	var app releaseApp
	if err := yaml.Unmarshal(data, &app); err != nil {
		return fmt.Errorf("read app.yaml: %w", err)
	}
	for root, page := range app.UI.Deck.Entities {
		if page.Release.IsZero() {
			continue
		}
		if err := app.check(dir, root, &page.Release); err != nil {
			return fmt.Errorf("ui.deck.entity_pages.%s.release: %w", root, err)
		}
	}
	return nil
}

func (a releaseApp) check(dir, root string, node *yaml.Node) error {
	data, err := yaml.Marshal(node)
	if err != nil {
		return err
	}
	dec := yaml.NewDecoder(bytes.NewReader(data))
	dec.KnownFields(true)
	var r Release
	if decodeErr := dec.Decode(&r); decodeErr != nil {
		return decodeErr
	}
	if checkErr := r.validate(); checkErr != nil {
		return checkErr
	}
	if r.Form != "" && a.Forms[r.Form].Type != root {
		return fmt.Errorf("form %q must have entity_type %q", r.Form, root)
	}
	page := a.Pages[r.Page]
	if page.Type != root {
		return fmt.Errorf("page %q must have entity_type %q", r.Page, root)
	}
	tabs := map[string]bool{}
	for _, tab := range page.Tabs {
		tabs[tab.ID] = true
	}
	if r.Versions.Tab != "" && !tabs[r.Versions.Tab] {
		return fmt.Errorf("missing versions tab %q", r.Versions.Tab)
	}
	if r.Editor != "" && !tabs[r.Editor] {
		return fmt.Errorf("missing editor tab %q", r.Editor)
	}
	if r.Review != nil && !tabs[r.Review.Tab] {
		return fmt.Errorf("missing review tab %q", r.Review.Tab)
	}
	for tab := range r.Publications {
		if !tabs[tab] {
			return fmt.Errorf("missing publication tab %q", tab)
		}
	}
	data, err = os.ReadFile(filepath.Join(dir, "schema.yaml"))
	if err != nil {
		return err
	}
	var s releaseSchema
	if parseErr := yaml.Unmarshal(data, &s); parseErr != nil {
		return parseErr
	}
	return s.check(root, r)
}

func (s releaseSchema) properties(entity string, props ...string) error {
	def, ok := s.Entities[entity]
	if !ok {
		return fmt.Errorf("unknown entity %q", entity)
	}
	for _, p := range props {
		if _, ok := def.Properties[p]; !ok {
			return fmt.Errorf("unknown property %s.%s", entity, p)
		}
	}
	return nil
}

func (s releaseSchema) copy(entity, copyName, from, to string) error {
	for _, face := range []string{from, to} {
		if _, ok := s.Entities[entity].Faces[face]; !ok {
			return fmt.Errorf("unknown face %s@%s", entity, face)
		}
	}
	c := s.Copies[copyName]
	if c.From != entity+"@"+from || c.To != entity+"@"+to {
		return fmt.Errorf("expected copy %s from %s@%s to %s@%s", copyName, entity, from, entity, to)
	}
	return nil
}

func (s releaseSchema) relation(name, from, to string) error {
	rel := s.Relations[name]
	if !slices.Contains(rel.From, from) || !slices.Contains(rel.To, to) {
		return fmt.Errorf("expected relation %s from %s to %s", name, from, to)
	}
	return nil
}

func (s releaseSchema) check(root string, r Release) error {
	v := r.Versions
	errs := []error{s.properties(root, v.Number),
		s.copy(root, v.Snapshot, v.Draft, v.Review), s.copy(root, v.Approve, v.Review, v.Approved)}
	if name := v.ApproveWithoutReview; name != "" {
		errs = append(errs, s.copy(root, name, v.Review, v.Approved))
		normal, override := s.Copies[v.Approve], s.Copies[name]
		if override.Guard.Permission == "" || override.Guard.Permission == normal.Guard.Permission || len(normal.Guard.Validations) == 0 {
			errs = append(errs, errors.New("approve_without_review needs a separate permission and an approval validation on the regular copy"))
		}
		if !reflect.DeepEqual(normal.Snapshot, override.Snapshot) ||
			!reflect.DeepEqual(normal.Relations, override.Relations) {

			errs = append(errs, errors.New("approve_without_review must preserve snapshot and relation settings"))
		}
	}
	if v.Atomic {
		snap := s.Copies[v.Snapshot].Snapshot
		if snap == nil || snap.Sequence != v.Number {
			errs = append(errs, errors.New("atomic versions require snapshot.sequence matching versions.number"))
		}
	}
	return errors.Join(errors.Join(errs...), s.checkRules(root, r), s.checkEditor(root, r),
		s.checkReview(root, r), s.checkPublications(root, r))
}
func (s releaseSchema) checkRules(root string, r Release) error {
	var errs []error
	for name, rule := range r.Rules {
		if !slices.Contains(s.Relations[name].From, root) {
			errs = append(errs, s.properties(root, name))
		}
		if rule.Selected != nil {
			errs = append(errs, s.properties(root, rule.Selected.Property))
		}
		if len(rule.Cells) > 0 {
			var def struct {
				Rows struct{ Fields map[string]yaml.Node }
			}
			node := s.Entities[root].Properties[name]
			if err := node.Decode(&def); err != nil {
				return err
			}
			for cell := range rule.Cells {
				if _, ok := def.Rows.Fields[cell]; !ok {
					errs = append(errs, fmt.Errorf("unknown cell %s.%s", name, cell))
				}
			}
		}
	}
	return errors.Join(errs...)
}

func (s releaseSchema) checkEditor(root string, r Release) error {
	var errs []error
	v := r.Versions
	for _, link := range r.EditorRelations {
		errs = append(errs, s.relation(link.Relation, root, link.Target))
		if link.Section == "" || link.Label == "" || s.Relations[link.Relation].Scope != "content" || s.Copies[v.Snapshot].Relations[link.Relation] != "replace" || s.Copies[v.Approve].Relations[link.Relation] != "replace" {
			errs = append(errs, fmt.Errorf("invalid editor relation %s", link.Relation))
		}
		if _, ok := s.Entities[link.Target].Faces[link.Face]; !ok {
			errs = append(errs, fmt.Errorf("unknown face %s@%s", link.Target, link.Face))
		}
	}
	return errors.Join(errs...)
}

func (s releaseSchema) checkReview(root string, r Release) error {
	var errs []error
	v := r.Versions
	if v.ReviewWorld != "" {
		if _, ok := s.Worlds[v.ReviewWorld]; !ok {
			errs = append(errs, fmt.Errorf("unknown review world %q", v.ReviewWorld))
		}
	}
	if v.Dependencies != "" {
		errs = append(errs, s.properties(root, v.Dependencies))
	}
	if q := r.Review; q != nil {
		if (q.StatusType == "") != (q.StatusPrefix == "") {
			errs = append(errs, errors.New("status_type and status_prefix must be configured together"))
		}
		if q.StatusType != "" {
			errs = append(errs, s.properties(q.StatusType, v.Number))
		}
		if q.RecordType != "" {
			errs = append(errs, s.properties(q.Requests, q.RecordType))
		}
		if q.Reference != "" {
			errs = append(errs, s.properties(q.Requests, q.Reference))
		}
		errs = append(errs, s.relation(q.Relation, q.Requests, root),
			s.properties(q.Requests, q.Record, q.Number, q.Name, q.Subject,
				q.Recipient, q.State, q.Deadline, q.Message),
			s.properties(q.Recipients, q.Display, q.Invitable))
	}
	return errors.Join(errs...)
}

func (s releaseSchema) checkPublications(root string, r Release) error {
	var errs []error
	v := r.Versions
	for _, p := range r.Publications {
		if p.Delivery != "" {
			errs = append(errs, s.properties(p.Delivery, "build", "release", "status", "checked", "confirmed"))
		}
		if p.ImpactWorld != "" {
			if _, ok := s.Worlds[p.ImpactWorld]; !ok {
				errs = append(errs, fmt.Errorf("unknown impact world %q", p.ImpactWorld))
			}
		}
		if p.Projection {
			errs = append(errs, s.checkProjection(root, v, p))
		}
		if _, ok := s.Worlds[p.World]; !ok {
			errs = append(errs, fmt.Errorf("unknown world %q", p.World))
		}
		errs = append(errs, s.relation(p.Relation, p.Entity, root),
			s.properties(p.Entity, p.Payload, p.Number, p.Record, p.State),
			s.copy(p.Entity, p.Publish, p.Selection, p.Published),
			s.copy(p.Entity, p.Withdraw, p.Selection, p.Published))
		for _, rel := range p.Relations {
			errs = append(errs, s.checkLink(root, v, rel))
		}
		for _, f := range p.Fields {
			errs = append(errs, s.properties(root, f.Property))
		}
	}
	return errors.Join(errs...)
}

func (l PublicationRelation) validate() error {
	if !slices.Contains([]string{"", "withdraw", "block", "retain", "omit"}, l.OnUnavailable) {
		return fmt.Errorf("unknown on_unavailable policy %q", l.OnUnavailable)
	}
	modes := []string{"", "tracked", "snapshot", "live"}
	if l.Label == "" || l.Target == "" || l.Face == "" || l.World == "" || len(l.Fields) == 0 || !slices.Contains(modes, l.Mode) {
		return errors.New("expected label, target, face, world, fields and a valid mode")
	}
	var keys []string
	for _, f := range l.Fields {
		if f.Label == "" || !slices.Contains(modes, f.Mode) {
			return fmt.Errorf("invalid label or mode for %s", f.Property)
		}
		if f.RequiresReview && (f.Mode == "live" || f.Mode == "" && l.Mode == "live") {
			return fmt.Errorf("live field %s cannot require review", f.Property)
		}
		keys = append(keys, f.Property)
	}
	return distinct("related property", keys...)
}

func (s releaseSchema) checkLink(root string, v VersionBinding, l PublicationRelation) error {
	if _, ok := s.Worlds[l.World]; !ok {
		return fmt.Errorf("unknown world %q", l.World)
	}
	if _, ok := s.Entities[l.Target].Faces[l.Face]; !ok {
		return fmt.Errorf("unknown face %s@%s", l.Target, l.Face)
	}
	if s.Relations[l.Relation].Scope != "content" {
		return fmt.Errorf("%s must be a content relation", l.Relation)
	}
	for _, name := range []string{v.Snapshot, v.Approve} {
		if s.Copies[name].Relations[l.Relation] != "replace" {
			return fmt.Errorf("copy %s must replace relation %s", name, l.Relation)
		}
	}
	var props []string
	if l.Available != "" {
		props = append(props, l.Available)
	}
	for _, f := range l.Fields {
		props = append(props, f.Property)
	}
	return errors.Join(s.relation(l.Relation, root, l.Target), s.properties(l.Target, props...))
}

func (s releaseSchema) checkProjection(root string, v VersionBinding, p PublicationBinding) error {
	snap := s.Copies[p.Publish].Snapshot
	if snap == nil || snap.Stage != "render" || snap.Projection == nil {
		return fmt.Errorf("copy %s needs a render projection", p.Publish)
	}
	cfg := snap.Projection
	if cfg.Source != root+"@"+v.Approved || cfg.Baseline != v.Dependencies ||
		cfg.Record != p.Record || cfg.Number != p.Number || cfg.Payload != p.Payload || cfg.Prefix != p.Prefix ||
		!slices.Equal(cfg.Fields, p.Fields) || len(cfg.Links) != len(p.Relations) {

		return fmt.Errorf("copy %s projection disagrees with publication settings", p.Publish)
	}
	for i, l := range p.Relations {
		link := cfg.Links[i]
		if link.Relation != l.Relation || link.Target != l.Target || link.Face != l.Face ||
			link.Available != l.Available || link.OnUnavailable != l.OnUnavailable ||
			len(link.Fields) != len(l.Fields) {

			return fmt.Errorf("copy %s mismatched link %s", p.Publish, l.Relation)
		}
		for j, f := range l.Fields {
			if f.Mode == "" {
				f.Mode = l.Mode
			}
			if f != link.Fields[j] {
				return fmt.Errorf("copy %s mismatched policy for %s", p.Publish, f.Property)
			}
		}
	}
	return nil
}
