package judge

import (
	"strings"
	"testing"
)

// TestRulesRejectShortcuts checks that each shortcut a problem's description
// rules out is rejected by Harness.Forbid, not merely by luck on some case.
func TestRulesRejectShortcuts(t *testing.T) {
	cases := []struct{ id, why, code string }{
		{"powx-n", "uses **", "def myPow(x, n):\n    return x ** n"},
		{"powx-n", "uses pow()", "def myPow(x, n):\n    return pow(x, n)"},
		{"powx-n", "uses math.pow", "import math\ndef myPow(x, n):\n    return math.pow(x, n)"},
		{"sum-of-two-integers", "uses +", "def getSum(a, b):\n    return a + b"},
		{"sum-of-two-integers", "uses -", "def getSum(a, b):\n    return a - (-b)"},
		{"sum-of-two-integers", "uses sum()", "def getSum(a, b):\n    return sum([a, b])"},
		{"product-of-array-except-self", "divides the total", "def productExceptSelf(nums):\n    total = 1\n    for x in nums:\n        total *= x\n    return [total // x for x in nums]"},
		{"product-of-array-except-self", "multiplies by x ** -1", "def productExceptSelf(nums):\n    total = 1\n    for x in nums:\n        total *= x\n    return [round(total * x ** -1) for x in nums]"},
		{"drill-integer-square-root", "uses ** 0.5", "def mySqrt(x):\n    return int(x ** 0.5)"},
		{"drill-integer-square-root", "uses math.isqrt", "from math import isqrt\ndef mySqrt(x):\n    return isqrt(x)"},
		{"drill-build-min-heap", "wraps heapq", "import heapq\nclass MinHeap:\n    def __init__(self):\n        self.items = []\n    def push(self, val):\n        heapq.heappush(self.items, val)\n    def peek(self):\n        return self.items[0] if self.items else -1\n    def size(self):\n        return len(self.items)\n    def toList(self):\n        return list(self.items)"},
		{"drill-heap-pop", "imports from heapq", "from heapq import heappush, heappop\nclass MinHeap:\n    def __init__(self):\n        self.items = []\n    def push(self, val):\n        heappush(self.items, val)\n    def pop(self):\n        return heappop(self.items) if self.items else -1\n    def peek(self):\n        return self.items[0] if self.items else -1\n    def size(self):\n        return len(self.items)\n    def toList(self):\n        return list(self.items)"},
		{"drill-heap-sort", "calls sorted()", "def heapSort(nums):\n    return sorted(nums)"},
		{"drill-heap-sort", "calls list.sort()", "def heapSort(nums):\n    nums.sort()\n    return nums"},
	}
	for _, c := range cases {
		t.Run(c.id+"/"+c.why, func(t *testing.T) {
			t.Parallel()
			p := problemByID(t, c.id)
			res, err := Run(p, c.code, &p.TestCases[0], Options{})
			if err != nil {
				t.Fatal(err)
			}
			if !strings.HasPrefix(res.Error, "RuleError:") {
				t.Errorf("code that %s was not stopped by the rule: passed=%v error=%q", c.why, res.Passed, res.Error)
			}
		})
	}
}
