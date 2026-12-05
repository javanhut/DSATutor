package judge

import (
	"testing"

	"dsatutor/internal/practice"
)

// TestAdvancedGraphsAStarDrills checks the A* reference passes and that an overestimating heuristic, a search with no heuristic, tie-breaking by position, closing cells on push, and a fake expansion count all fail.
func TestAdvancedGraphsAStarDrills(t *testing.T) {
	if testing.Short() {
		t.Skip("runs Python for every test case")
	}
	find := func(id string) *practice.Problem {
		for _, q := range practice.EmbeddedProblems {
			if q.ID == id {
				return q
			}
		}
		t.Fatalf("no problem %s", id)
		return nil
	}
	for _, id := range []string{"drill-astar-grid"} {
		id := id
		t.Run(id+"/reference", func(t *testing.T) {
			t.Parallel()
			p := find(id)
			for i := range p.TestCases {
				res, err := Run(p, p.Solution.Code, &p.TestCases[i], Options{})
				if err != nil || !res.Passed {
					t.Errorf("reference fails case %d (%s): %v %+v", i+1, p.TestCases[i].Note, err, res)
				}
			}
		})
	}
	cases := []struct{ id, why, code string }{
		{"drill-astar-grid", "uses 4 times the Manhattan distance (an inadmissible heuristic)", `import heapq


def aStar(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    goalRow, goalCol = goal

    def heuristic(r, c):
        return 4 * (abs(r - goalRow) + abs(c - goalCol))

    startRow, startCol = start
    best = [[float("inf")] * cols for _ in range(rows)]
    closed = [[False] * cols for _ in range(rows)]
    best[startRow][startCol] = 0
    h0 = heuristic(startRow, startCol)
    heap = [(h0, h0, 0, startRow, startCol)]
    expanded = 0
    while heap:
        f, h, g, r, c = heapq.heappop(heap)
        if closed[r][c]:
            continue
        closed[r][c] = True
        expanded += 1
        if (r, c) == (goalRow, goalCol):
            return [g, expanded]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and g + 1 < best[nr][nc]:
                best[nr][nc] = g + 1
                nh = heuristic(nr, nc)
                heapq.heappush(heap, (g + 1 + nh, nh, g + 1, nr, nc))
    return [-1, expanded]`},
		{"drill-astar-grid", "has no heuristic (Dijkstra)", `import heapq


def aStar(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    goalRow, goalCol = goal

    def heuristic(r, c):
        return 0

    startRow, startCol = start
    best = [[float("inf")] * cols for _ in range(rows)]
    closed = [[False] * cols for _ in range(rows)]
    best[startRow][startCol] = 0
    h0 = heuristic(startRow, startCol)
    heap = [(h0, h0, 0, startRow, startCol)]
    expanded = 0
    while heap:
        f, h, g, r, c = heapq.heappop(heap)
        if closed[r][c]:
            continue
        closed[r][c] = True
        expanded += 1
        if (r, c) == (goalRow, goalCol):
            return [g, expanded]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and g + 1 < best[nr][nc]:
                best[nr][nc] = g + 1
                nh = heuristic(nr, nc)
                heapq.heappush(heap, (g + 1 + nh, nh, g + 1, nr, nc))
    return [-1, expanded]`},
		{"drill-astar-grid", "breaks f ties by cell position instead of by h", `import heapq


def aStar(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    goalRow, goalCol = goal

    def heuristic(r, c):
        return abs(r - goalRow) + abs(c - goalCol)

    startRow, startCol = start
    best = [[float("inf")] * cols for _ in range(rows)]
    closed = [[False] * cols for _ in range(rows)]
    best[startRow][startCol] = 0
    h0 = heuristic(startRow, startCol)
    heap = [(h0, startRow, startCol, 0)]
    expanded = 0
    while heap:
        f, r, c, g = heapq.heappop(heap)
        if closed[r][c]:
            continue
        closed[r][c] = True
        expanded += 1
        if (r, c) == (goalRow, goalCol):
            return [g, expanded]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and g + 1 < best[nr][nc]:
                best[nr][nc] = g + 1
                nh = heuristic(nr, nc)
                heapq.heappush(heap, (g + 1 + nh, nr, nc, g + 1))
    return [-1, expanded]`},
		{"drill-astar-grid", "marks cells closed when pushed", `import heapq


def aStar(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    goalRow, goalCol = goal
    startRow, startCol = start
    seen = {(startRow, startCol)}
    h0 = abs(startRow - goalRow) + abs(startCol - goalCol)
    heap = [(h0, h0, 0, startRow, startCol)]
    expanded = 0
    while heap:
        f, h, g, r, c = heapq.heappop(heap)
        expanded += 1
        if (r, c) == (goalRow, goalCol):
            return [g, expanded]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and (nr, nc) not in seen:
                seen.add((nr, nc))
                nh = abs(nr - goalRow) + abs(nc - goalCol)
                heapq.heappush(heap, (g + 1 + nh, nh, g + 1, nr, nc))
    return [-1, expanded]`},
		{"drill-astar-grid", "reports a made-up tiny expansion count", `import heapq


def aStar(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    goalRow, goalCol = goal

    def heuristic(r, c):
        return abs(r - goalRow) + abs(c - goalCol)

    startRow, startCol = start
    best = [[float("inf")] * cols for _ in range(rows)]
    closed = [[False] * cols for _ in range(rows)]
    best[startRow][startCol] = 0
    h0 = heuristic(startRow, startCol)
    heap = [(h0, h0, 0, startRow, startCol)]
    expanded = 0
    while heap:
        f, h, g, r, c = heapq.heappop(heap)
        if closed[r][c]:
            continue
        closed[r][c] = True
        expanded += 1
        if (r, c) == (goalRow, goalCol):
            return [g, 1]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and g + 1 < best[nr][nc]:
                best[nr][nc] = g + 1
                nh = heuristic(nr, nc)
                heapq.heappush(heap, (g + 1 + nh, nh, g + 1, nr, nc))
    return [-1, expanded]`},
	}
	for _, c := range cases {
		c := c
		t.Run(c.id+"/"+c.why, func(t *testing.T) {
			t.Parallel()
			p := find(c.id)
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
