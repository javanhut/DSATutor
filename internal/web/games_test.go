package web

import (
	"bytes"
	"encoding/json"
	"os"
	"os/exec"
	"testing"

	"dsatutor/internal/chapter"
)

// Every chapter opens on games. testdata/games.cjs wins each level on many
// random rounds, tries the wrong moves too, and holds the text to its limits.
func TestLessonGames(t *testing.T) {
	chapters, err := json.Marshal(chapter.DefaultChapters())
	if err != nil {
		t.Fatal(err)
	}
	// The script is read by node, not Go, so touch what decides the result here
	// or go test would reuse a cached pass.
	os.Getenv("GAME_CHAPTERS")
	os.Stat("testdata/games.cjs")
	cmd := exec.Command(nodePath(t), "testdata/games.cjs")
	cmd.Stdin = bytes.NewReader(chapters)
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Errorf("%v\n%s", err, out)
	}
	t.Logf("%s", out)
}
