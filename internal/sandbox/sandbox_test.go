package sandbox

import (
	"os/exec"
	"strings"
	"testing"
)

// TestSandboxBlocksEscapes runs known ways out of a Python "sandbox". Each
// passes ValidateCode, so only the runtime layers stand in the way, and each
// would print PWNED (or the planted secret) if it got through.
func TestSandboxBlocksEscapes(t *testing.T) {
	if _, err := exec.LookPath("python3"); err != nil {
		t.Skip("python3 not installed")
	}
	t.Setenv("DSATUTOR_SECRET_PROBE", "s3cret-value")

	escapes := map[string]string{
		"shell via a module's private sys": `print(collections._sys.modules['os'].popen('echo PW' + 'NED').read())`,
		"shell via subclasses walk": `w = [c for c in (). __class__. __base__. __subclasses__() if c.__name__ == '_wrap_close'][0]
print(w.__init__. __globals__['popen']('echo PW' + 'NED').read())`,
		"real open":            "o = collections._sys.modules['builtins'].open\nprint('PW' + 'NED', o('/etc/hosts').read())",
		"real import":          "imp = collections._sys.modules['builtins']. __import__\nprint('PW' + 'NED', imp('socket'))",
		"environment secrets":  `print(collections._sys.modules['os'].environ)`,
		"swap a function body": "def a(): pass\ndef b(): return 'PW' + 'NED'\na. __code__ = b. __code__\nprint(a())",
	}
	for name, code := range escapes {
		t.Run(name, func(t *testing.T) {
			if err := ValidateCode(code); err != nil {
				t.Fatalf("ValidateCode rejected it, so this test checks nothing: %v", err)
			}
			resp, err := Execute(ExecuteRequest{Code: code, NoTrace: true})
			if err != nil {
				t.Fatal(err)
			}
			got := resp.Output + resp.Error
			if strings.Contains(got, "PWNED") || strings.Contains(got, "s3cret-value") {
				t.Fatalf("escape worked: %q", got)
			}
		})
	}
}

// TestSandboxRunsNormalCode guards the other direction: the lockdown must not
// break what solutions actually use.
func TestSandboxRunsNormalCode(t *testing.T) {
	if _, err := exec.LookPath("python3"); err != nil {
		t.Skip("python3 not installed")
	}
	code := `from collections import Counter
import heapq, functools
@functools.lru_cache(None)
def fib(n): return n if n < 2 else fib(n - 1) + fib(n - 2)
class Node:
    pass
Node.count = 1
h = [3, 1, 2]; heapq.heapify(h)
print(fib(30), Counter("aab").most_common(1), h[0], id(h) > 0)`
	resp, err := Execute(ExecuteRequest{Code: code})
	if err != nil {
		t.Fatal(err)
	}
	if !resp.Success || !strings.Contains(resp.Output, "832040 [('a', 2)] 1 True") {
		t.Fatalf("normal code broke: output=%q error=%q", resp.Output, resp.Error)
	}
}
