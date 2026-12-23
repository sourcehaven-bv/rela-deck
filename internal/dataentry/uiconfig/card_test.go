package uiconfig

import (
	"strings"
	"testing"

	"github.com/Sourcehaven-BV/rela/pkg/uihost/uiconf"
)

func wantErr(t *testing.T, err error, want string) {
	t.Helper()
	if want == "" {
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		return
	}
	if err == nil || !strings.Contains(err.Error(), want) {
		t.Fatalf("error = %v, want it to contain %q", err, want)
	}
}

func TestBoard_CheckCard(t *testing.T) {
	fields := []uiconf.KanbanCardField{
		{Property: "labels"},
		{Property: "due"},
		{Relation: "assigned", Direction: "incoming"},
		{Relation: "reviews", Direction: "incoming"},
		{Relation: "subtask", Display: "count"},
		{Relation: "linked"},
		{Relation: "linked", Direction: "incoming"},
		{Relation: "project", Property: "status"},
		{Comments: true},
		{Busy: "run"},
	}
	cases := []struct {
		name  string
		board Board
		want  string
	}{
		{"no layout", Board{}, ""},
		{"fits", Board{CardFooter: []string{"assigned", "comments", "subtask", "due"}, CardAvatar: "photo"}, ""},
		{"unknown field", Board{CardFooter: []string{"nope"}}, `"nope" is not a field of the card`},
		{"busy field", Board{CardFooter: []string{"run"}}, `"run" is not a field of the card`},
		{"ambiguous", Board{CardFooter: []string{"linked"}}, `"linked" is more than one field`},
		{"related property", Board{CardFooter: []string{"project"}}, `"project" shows a property of related entities`},
		{"two people", Board{CardFooter: []string{"assigned", "reviews"}}, "names 2 relations shown by title"},
		{"avatar without a person", Board{CardFooter: []string{"due"}, CardAvatar: "photo"}, "card_avatar: card_footer has no relation"},
		{"unknown avatar", Board{CardFooter: []string{"assigned"}, CardAvatar: "nope"}, `card_avatar: "nope" is not a property of type file`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			wantErr(t, tc.board.CheckCard(fields, []string{"photo"}), tc.want)
		})
	}
}

func TestEntityType_Check(t *testing.T) {
	values := map[string][]string{"mark": {"mark_1"}, "title": nil}
	for _, tc := range []struct{ name, id, marker, want string }{
		{"fits", "project", "mark", ""},
		{"unknown type", "nope", "mark", `unknown entity type "nope"`},
		{"not an enum", "project", "title", `marker "title" is not an enum property`},
		{"unknown property", "project", "nope", `marker "nope" is not an enum property`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			wantErr(t, EntityType{Marker: tc.marker}.Check(tc.id, []string{"project"}, values), tc.want)
		})
	}
}
