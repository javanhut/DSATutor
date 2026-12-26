package web

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"dsatutor/internal/practice"
)

// Browsers skip a script with a syntax error and carry on without it, so a bad
// merge can silently remove a whole feature.
func TestScriptsParse(t *testing.T) {
	node := nodePath(t)
	scripts, _ := filepath.Glob("static/*.js")
	if len(scripts) == 0 {
		t.Fatal("no scripts found")
	}
	for _, script := range scripts {
		src, err := os.Open(script)
		if err != nil {
			t.Fatal(err)
		}
		// Through stdin, so a package.json further up can't turn these plain
		// scripts into ES modules.
		check := exec.Command(node, "--check", "--input-type=commonjs", "-")
		check.Stdin = src
		out, err := check.CombinedOutput()
		src.Close()
		if err != nil {
			t.Errorf("%s: %v\n%s", script, err, out)
		}
	}
}

// Runs the playback, sandbox and editor-fallback checks in testdata.
func TestPlayback(t *testing.T) {
	if out, err := exec.Command(nodePath(t), "testdata/playback.cjs").CombinedOutput(); err != nil {
		t.Errorf("%v\n%s", err, out)
	}
}

func nodePath(t *testing.T) string {
	t.Helper()
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("node is not installed")
	}
	return node
}

// TestReasoningGames plays every "Reason it out" board on random instances and
// checks that each case has one.
func TestReasoningGames(t *testing.T) {
	args := []string{"testdata/reason-games.cjs"}
	for _, c := range practice.ReasoningCases {
		args = append(args, c.ProblemID)
	}
	if out, err := exec.Command(nodePath(t), args...).CombinedOutput(); err != nil {
		t.Errorf("%v\n%s", err, out)
	}
}
