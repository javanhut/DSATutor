package judge

import (
	"testing"

	"dsatutor/internal/practice"
)

// TestScaleDrillsRejectMistakes checks that the NP-hard and large-data drills
// (Held-Karp TSP, reservoir sampling, count-min sketch) fail the realistic
// mistakes their tests and notes promise to catch. The reference solutions
// are run by TestReferenceSolutions.
func TestScaleDrillsRejectMistakes(t *testing.T) {
	if testing.Short() {
		t.Skip("runs Python for every test case")
	}
	cases := []struct{ id, why, code string }{
		{"drill-tsp-bitmask", "tries every permutation (times out at 12 cities)", `from itertools import permutations

def shortestTour(dist):
    n = len(dist)
    best = float("inf")
    for order in permutations(range(1, n)):
        cost = 0
        cur = 0
        for c in order:
            cost += dist[cur][c]
            cur = c
        cost += dist[cur][0]
        best = min(best, cost)
    return best if n > 1 else 0`},
		{"drill-tsp-bitmask", "forgets the edge back to city 0", `def shortestTour(dist):
    n = len(dist)
    INF = float("inf")
    best = [[INF] * n for _ in range(1 << n)]
    best[1][0] = 0
    for mask in range(1 << n):
        for last in range(n):
            if best[mask][last] == INF:
                continue
            for nxt in range(n):
                if mask & (1 << nxt):
                    continue
                cost = best[mask][last] + dist[last][nxt]
                if cost < best[mask | (1 << nxt)][nxt]:
                    best[mask | (1 << nxt)][nxt] = cost
    return min(best[(1 << n) - 1])`},
		{"drill-tsp-bitmask", "nearest-neighbour heuristic", `def shortestTour(dist):
    n = len(dist)
    seen = {0}
    cur = 0
    total = 0
    for _ in range(n - 1):
        nxt = min((j for j in range(n) if j not in seen), key=lambda j: dist[cur][j])
        total += dist[cur][nxt]
        seen.add(nxt)
        cur = nxt
    return total + dist[cur][0]`},
		{"drill-tsp-bitmask", "tests mask & nxt instead of mask & (1 << nxt)", `def shortestTour(dist):
    n = len(dist)
    INF = float("inf")
    best = [[INF] * n for _ in range(1 << n)]
    best[1][0] = 0
    for mask in range(1 << n):
        for last in range(n):
            if best[mask][last] == INF:
                continue
            for nxt in range(n):
                if mask & nxt:
                    continue
                cost = best[mask][last] + dist[last][nxt]
                if cost < best[mask | (1 << nxt)][nxt]:
                    best[mask | (1 << nxt)][nxt] = cost
    full = (1 << n) - 1
    return min(best[full][last] + dist[last][0] for last in range(n))`},
		{"drill-reservoir-sampling", "tests j <= k", `def reservoirSample(stream, k, draws):
    sample = []
    for i, item in enumerate(stream):
        if i < k:
            sample.append(item)
        else:
            j = draws[i]
            if j <= k:
                sample[j % k] = item
    return sample`},
		{"drill-reservoir-sampling", "replaces the last slot instead of slot j", `def reservoirSample(stream, k, draws):
    sample = []
    for i, item in enumerate(stream):
        if i < k:
            sample.append(item)
        elif draws[i] < k:
            sample[-1] = item
    return sample`},
		{"drill-reservoir-sampling", "replaces slot j every time, ignoring the j < k test", `def reservoirSample(stream, k, draws):
    sample = []
    for i, item in enumerate(stream):
        if i < k:
            sample.append(item)
        else:
            sample[draws[i] % k] = item
    return sample`},
		{"drill-reservoir-sampling", "keeps only the first k items", `def reservoirSample(stream, k, draws):
    return stream[:k]`},
		{"drill-count-min-sketch", "estimates with the first row only", `class CountMin:
    def __init__(self, width, depth):
        self.width, self.depth = width, depth
        self.table = [[0] * width for _ in range(depth)]

    def _col(self, row, item):
        return ((2 * row + 3) * item + 5 * row + 1) % 10007 % self.width

    def add(self, item):
        for r in range(self.depth):
            self.table[r][self._col(r, item)] += 1

    def estimate(self, item):
        return self.table[0][self._col(0, item)]

    def row(self, r):
        return list(self.table[r])`},
		{"drill-count-min-sketch", "estimates with the maximum over rows", `class CountMin:
    def __init__(self, width, depth):
        self.width, self.depth = width, depth
        self.table = [[0] * width for _ in range(depth)]

    def _col(self, row, item):
        return ((2 * row + 3) * item + 5 * row + 1) % 10007 % self.width

    def add(self, item):
        for r in range(self.depth):
            self.table[r][self._col(r, item)] += 1

    def estimate(self, item):
        return max(self.table[r][self._col(r, item)] for r in range(self.depth))

    def row(self, r):
        return list(self.table[r])`},
		{"drill-count-min-sketch", "uses the same hash in every row", `class CountMin:
    def __init__(self, width, depth):
        self.width, self.depth = width, depth
        self.table = [[0] * width for _ in range(depth)]

    def _col(self, row, item):
        return (3 * item + 1) % 10007 % self.width

    def add(self, item):
        for r in range(self.depth):
            self.table[r][self._col(r, item)] += 1

    def estimate(self, item):
        return min(self.table[r][self._col(r, item)] for r in range(self.depth))

    def row(self, r):
        return list(self.table[r])`},
		{"drill-count-min-sketch", "adds to row 0 only", `class CountMin:
    def __init__(self, width, depth):
        self.width, self.depth = width, depth
        self.table = [[0] * width for _ in range(depth)]

    def _col(self, row, item):
        return ((2 * row + 3) * item + 5 * row + 1) % 10007 % self.width

    def add(self, item):
        self.table[0][self._col(0, item)] += 1

    def estimate(self, item):
        return min(self.table[r][self._col(r, item)] for r in range(self.depth))

    def row(self, r):
        return list(self.table[r])`},
		{"drill-count-min-sketch", "stores exact counts in a dictionary, ignoring the table", `class CountMin:
    def __init__(self, width, depth):
        self.width, self.depth = width, depth
        self.table = [[0] * width for _ in range(depth)]
        self.exact = {}

    def add(self, item):
        self.exact[item] = self.exact.get(item, 0) + 1

    def estimate(self, item):
        return self.exact.get(item, 0)

    def row(self, r):
        return list(self.table[r])`},
	}
	for _, c := range cases {
		c := c
		t.Run(c.id+"/"+c.why, func(t *testing.T) {
			t.Parallel()
			var p *practice.Problem
			for _, q := range practice.EmbeddedProblems {
				if q.ID == c.id {
					p = q
				}
			}
			if p == nil {
				t.Fatalf("no problem %s", c.id)
			}
			for i := range p.TestCases {
				res, err := Run(p, c.code, &p.TestCases[i], Options{})
				if err != nil {
					t.Fatalf("case %d: %v", i+1, err)
				}
				if !res.Passed {
					return
				}
			}
			t.Errorf("code that %s passed every case", c.why)
		})
	}
}
