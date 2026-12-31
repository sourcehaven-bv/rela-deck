package uiconfig

type EditorRelation struct {
	Available string `yaml:"available" json:"available,omitempty"`
	Relation  string `yaml:"relation" json:"relation"`
	Target    string `yaml:"target" json:"target"`
	Label     string `yaml:"label" json:"label"`
	Section   string `yaml:"section" json:"section"`
	Face      string `yaml:"face" json:"face"`
}

type ReleaseFieldRule struct {
	Position    int `yaml:"position" json:"position,omitempty"`
	Suggestions []struct {
		When  string `yaml:"when" json:"when"`
		Value string `yaml:"value" json:"value"`
	} `yaml:"suggestions" json:"suggestions,omitempty"`
	DefaultChecked bool   `yaml:"default_checked" json:"default_checked,omitempty"`
	DefaultFrom    string `yaml:"default_from" json:"default_from,omitempty"`
	VisibleWhen    string `yaml:"visible_when" json:"visible_when,omitempty"`
	RequiredWhen   string `yaml:"required_when" json:"required_when,omitempty"`
	Selected       *struct {
		Property string `yaml:"property" json:"property"`
		Value    string `yaml:"value" json:"value"`
	} `yaml:"selected" json:"selected,omitempty"`
	Cells map[string]ReleaseFieldRule `yaml:"cells" json:"cells,omitempty"`
}

type ReleaseNotice struct {
	Section string `yaml:"section" json:"section"`
	When    string `yaml:"when" json:"when"`
	Text    string `yaml:"text" json:"text"`
}

type Release struct {
	Form            string                        `yaml:"form" json:"form,omitempty"`
	Rules           map[string]ReleaseFieldRule   `yaml:"rules" json:"rules,omitempty"`
	Notices         []ReleaseNotice               `yaml:"notices" json:"notices,omitempty"`
	EditorRelations []EditorRelation              `yaml:"editor_relations" json:"editor_relations,omitempty"`
	Page            string                        `yaml:"page" json:"page"`
	Editor          string                        `yaml:"editor" json:"editor,omitempty"`
	Versions        VersionBinding                `yaml:"versions" json:"versions"`
	Review          *ReviewBinding                `yaml:"review" json:"review,omitempty"`
	Publications    map[string]PublicationBinding `yaml:"publications" json:"publications,omitempty"`
}

type VersionBinding struct {
	Tab                  string `yaml:"tab" json:"tab,omitempty"`
	ReviewWorld          string `yaml:"review_world" json:"review_world,omitempty"`
	Atomic               bool   `yaml:"atomic" json:"atomic,omitempty"`
	Dependencies         string `yaml:"dependencies" json:"dependencies,omitempty"`
	Draft                string `yaml:"draft" json:"draft"`
	Review               string `yaml:"review" json:"review"`
	Approved             string `yaml:"approved" json:"approved"`
	Number               string `yaml:"number" json:"number"`
	Snapshot             string `yaml:"snapshot" json:"snapshot"`
	ApproveWithoutReview string `yaml:"approve_without_review" json:"approve_without_review,omitempty"`
	Approve              string `yaml:"approve" json:"approve"`
}

type ReviewBinding struct {
	StatusType   string       `yaml:"status_type" json:"status_type,omitempty"`
	StatusPrefix string       `yaml:"status_prefix" json:"status_prefix,omitempty"`
	RecordType   string       `yaml:"record_type" json:"record_type,omitempty"`
	Reference    string       `yaml:"reference" json:"reference,omitempty"`
	Tab          string       `yaml:"tab" json:"tab"`
	Requests     string       `yaml:"requests" json:"requests"`
	Recipients   string       `yaml:"recipients" json:"recipients"`
	Relation     string       `yaml:"relation" json:"relation"`
	Prefix       string       `yaml:"prefix" json:"prefix"`
	Record       string       `yaml:"record" json:"record"`
	Number       string       `yaml:"number" json:"number"`
	Recipient    string       `yaml:"recipient" json:"recipient"`
	Name         string       `yaml:"name" json:"name"`
	Subject      string       `yaml:"subject" json:"subject"`
	State        string       `yaml:"state" json:"state"`
	Deadline     string       `yaml:"deadline" json:"deadline"`
	Message      string       `yaml:"message" json:"message"`
	Display      string       `yaml:"display" json:"display"`
	Invitable    string       `yaml:"invitable" json:"invitable"`
	Initial      string       `yaml:"initial" json:"initial"`
	Steps        []ReviewStep `yaml:"steps" json:"steps"`
	Decisions    []Decision   `yaml:"decisions" json:"decisions"`
}

type ReviewStep struct {
	When  string `yaml:"when" json:"when"`
	Label string `yaml:"label" json:"label"`
}

type Decision struct {
	Value    string `yaml:"value" json:"value"`
	Label    string `yaml:"label" json:"label"`
	Status   string `yaml:"status" json:"status"`
	Comment  bool   `yaml:"comment" json:"comment,omitempty"`
	Positive bool   `yaml:"positive" json:"positive,omitempty"`
}

type PublicationBinding struct {
	ImpactWorld string                `yaml:"impact_world" json:"impact_world,omitempty"`
	Receipt     string                `yaml:"receipt" json:"receipt,omitempty"`
	Delivery    string                `yaml:"delivery" json:"delivery,omitempty"`
	Projection  bool                  `yaml:"projection" json:"projection,omitempty"`
	Inbox       string                `yaml:"inbox" json:"inbox,omitempty"`
	Relations   []PublicationRelation `yaml:"relations" json:"relations,omitempty"`
	Entity      string                `yaml:"entity" json:"entity"`
	Relation    string                `yaml:"relation" json:"relation"`
	Prefix      string                `yaml:"prefix" json:"prefix"`
	World       string                `yaml:"world" json:"world"`
	Selection   string                `yaml:"selection" json:"selection"`
	Published   string                `yaml:"published" json:"published"`
	State       string                `yaml:"state" json:"state"`
	Online      string                `yaml:"online" json:"online"`
	Record      string                `yaml:"record" json:"record"`
	Number      string                `yaml:"number" json:"number"`
	Payload     string                `yaml:"payload" json:"payload"`
	Publish     string                `yaml:"publish" json:"publish"`
	Withdraw    string                `yaml:"withdraw" json:"withdraw"`
	Title       string                `yaml:"title" json:"title"`
	Fields      []PublicationField    `yaml:"fields" json:"fields"`
}

type PublicationField struct {
	Property string `yaml:"property" json:"property"`
	Required bool   `yaml:"required" json:"required,omitempty"`
	Default  bool   `yaml:"default" json:"default,omitempty"`
}

type PublicationRelation struct {
	Inverse       string         `yaml:"inverse" json:"inverse,omitempty"`
	OnUnavailable string         `yaml:"on_unavailable" json:"on_unavailable,omitempty"`
	Relation      string         `yaml:"relation" json:"relation"`
	Label         string         `yaml:"label" json:"label"`
	Target        string         `yaml:"target" json:"target"`
	Face          string         `yaml:"face" json:"face"`
	World         string         `yaml:"world" json:"world"`
	Available     string         `yaml:"available" json:"available,omitempty"`
	Mode          string         `yaml:"mode" json:"mode,omitempty"`
	Fields        []RelatedField `yaml:"fields" json:"fields"`
}

type RelatedField struct {
	PublicationField `yaml:",inline"`
	Label            string `yaml:"label" json:"label"`
	Mode             string `yaml:"mode" json:"mode,omitempty"`
	RequiresReview   bool   `yaml:"requires_review" json:"requires_review,omitempty"`
}
