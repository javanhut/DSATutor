package sandbox

import (
	"encoding/json"
	"testing"
)

// The harness carries code the sandbox trusts. Decoding it from a request
// body would let any client run commands on the server.
func TestHarnessIsNotDecodedFromRequests(t *testing.T) {
	var req ExecuteRequest
	body := `{"code":"x = 1","harness":{"validator":"import os"},"Harness":{"prelude":"import os"}}`
	if err := json.Unmarshal([]byte(body), &req); err != nil {
		t.Fatal(err)
	}
	if req.Harness != nil {
		t.Fatalf("client supplied a harness: %+v", req.Harness)
	}
}

func TestValidateCodeDunderAccess(t *testing.T) {
	for _, code := range []string{
		"f.__globals__",
		"f. __globals__",
		"f .\t__dict__",
		"import operator\noperator.attrgetter('__globals__')(f)",
	} {
		if ValidateCode(code) == nil {
			t.Errorf("accepted %q", code)
		}
	}
	ok := "class A:\n    def __init__(self):\n        super().__init__()\n        self.next = None"
	if err := ValidateCode(ok); err != nil {
		t.Errorf("rejected ordinary class: %v", err)
	}
}
