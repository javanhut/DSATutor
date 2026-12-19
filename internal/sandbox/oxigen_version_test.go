package sandbox

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// With an oxigen too old for the harness, the learner must hear about the
// installation, not about a syntax error in a file they never wrote.
func TestOldOxigenIsNamed(t *testing.T) {
	old := filepath.Join(t.TempDir(), "oxigen")
	script := "#!/bin/sh\nif [ \"$1\" = --version ]; then echo 'oxigen 0.0.1'; exit; fi\necho 'error: expected In, got Comma' >&2\nexit 1\n"
	if err := os.WriteFile(old, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	defer func(binary string) { OxigenBinary = binary }(OxigenBinary)
	OxigenBinary = old

	res, err := Execute(ExecuteRequest{
		Code:     "fun f() {\n    give 1\n}",
		Language: "oxigen",
		Harness:  &HarnessSpec{Function: "f", Inputs: map[string]interface{}{}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(res.Error, "Oxigen 0.0.1 at "+old) || strings.Contains(res.Error, "expected In") {
		t.Errorf("error = %q, want it to name the old release", res.Error)
	}
}
