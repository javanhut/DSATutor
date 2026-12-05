package practice

// BitNPDrills continue the bit manipulation foundations with the one place
// bitmasks are the intended answer to an NP-hard problem: Held-Karp for the
// travelling salesman problem with at most 12 cities.

func init() {
	EmbeddedProblems = append(EmbeddedProblems, BitNPDrills...)
}

var BitNPDrills = []*Problem{
	{
		ID:              "drill-tsp-bitmask",
		Number:          0,
		Kind:            KindDrill,
		Order:           9,
		Title:           "Travelling Salesman with Bitmask DP",
		Slug:            "drill-tsp-bitmask",
		Difficulty:      "Hard",
		Category:        "bit-manipulation",
		Tags:            []string{"Bit Manipulation", "Dynamic Programming", "Bitmask DP", "TSP", "NP-Complete", "Foundations"},
		RelatedChapters: []int{20, 16, 21, 12},
		Description:     "A courier starts at city `0`, must visit every other city exactly once, and then return to city `0`. `dist[i][j]` is the cost of going directly from city `i` to city `j` (it may differ from `dist[j][i]`, and `dist[i][i]` is 0). Return the smallest possible total cost of such a tour.\n\nThis is the **travelling salesman problem (TSP)**, the most famous NP-hard problem: no algorithm is known that is polynomial in the number of cities. The obvious method tries every ordering, `(n - 1)!` of them, which is already about 40 million for 12 cities. But a tiny `n` is exactly the hint that an exponential-in-n algorithm is intended. The **Held-Karp** algorithm is the bitmask DP: the state `best[mask][last]` is the cheapest path that starts at city 0, visits exactly the cities whose bits are set in `mask`, and ends at city `last`. From a state you extend to any unvisited city `nxt`: `best[mask | (1 << nxt)][nxt] = min(..., best[mask][last] + dist[last][nxt])`. The answer closes the loop: the minimum over `last` of `best[full][last] + dist[last][0]`, where `full` has all `n` bits set. That is `2^n * n` states with `n` transitions each, O(2^n * n^2) in total, vastly less than `(n - 1)!` but still exponential, as it must be for an NP-hard problem.",
		Constraints:     []string{"1 <= n <= 12 (n = len(dist))", "0 <= dist[i][j] <= 100", "dist[i][i] = 0", "Costs need not be symmetric or obey the triangle inequality"},
		Examples: []Example{
			{Input: "dist = [[0,10,15,20],[10,0,35,25],[15,35,0,30],[20,25,30,0]]", Output: "80", Explanation: "The best tour is 0 to 1 (10), 1 to 3 (25), 3 to 2 (30), 2 back to 0 (15): total 80."},
			{Input: "dist = [[0,5],[7,0]]", Output: "12", Explanation: "With two cities the tour goes to city 1 and back: 5 + 7."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"dist": [][]int{{0, 10, 15, 20}, {10, 0, 35, 25}, {15, 35, 0, 30}, {20, 25, 30, 0}}}, Expected: 80, Note: "example 1: the classic four cities; the best tour has length 80"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 5}, {7, 0}}}, Expected: 12, Note: "example 2: two cities, the tour goes there and back: 5 + 7 = 12"},
			{Input: map[string]interface{}{"dist": [][]int{{0}}}, Expected: 0, Hidden: true, Note: "one city: the tour is empty, length 0"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 1, 9}, {9, 0, 1}, {1, 9, 0}}}, Expected: 3, Hidden: true, Note: "three cities with one-way costs: only the direction 0 to 1 to 2 and home is cheap"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 9, 37, 55, 52, 49}, {9, 0, 5, 17, 8, 32}, {37, 5, 0, 49, 29, 31}, {55, 17, 49, 0, 42, 25}, {52, 8, 29, 42, 0, 51}, {49, 32, 31, 25, 51, 0}}}, Expected: 152, Hidden: true, Note: "nearest-neighbour trap: always visiting the closest unvisited city gives a longer tour than the best one"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 55, 25, 49, 57, 27, 3}, {17, 0, 33, 32, 26, 59, 51}, {54, 20, 0, 31, 23, 38, 58}, {59, 14, 33, 0, 9, 19, 9}, {49, 7, 40, 52, 0, 17, 59}, {35, 46, 52, 39, 58, 0, 10}, {20, 7, 47, 5, 58, 55, 0}}}, Expected: 111, Hidden: true, Note: "asymmetric costs: dist[i][j] differs from dist[j][i], so a tour has a direction"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 40, 17, 48, 23, 51, 45, 54, 48}, {40, 0, 42, 60, 34, 2, 54, 30, 50}, {17, 42, 0, 16, 42, 4, 58, 11, 8}, {48, 60, 16, 0, 24, 31, 56, 16, 25}, {23, 34, 42, 24, 0, 35, 7, 37, 16}, {51, 2, 4, 31, 35, 0, 1, 47, 14}, {45, 54, 58, 56, 7, 1, 0, 27, 18}, {54, 30, 11, 16, 37, 47, 27, 0, 12}, {48, 50, 8, 25, 16, 14, 18, 12, 0}}}, Expected: 127, Hidden: true, Note: "nine cities: a quick check that the return to city 0 is counted"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 29, 56, 36, 55, 60, 50, 30, 29, 33, 55, 38}, {29, 0, 13, 12, 52, 33, 31, 41, 40, 51, 12, 7}, {56, 13, 0, 29, 20, 10, 6, 35, 52, 57, 45, 41}, {36, 12, 29, 0, 3, 39, 26, 29, 42, 48, 40, 42}, {55, 52, 20, 3, 0, 11, 40, 1, 54, 34, 5, 4}, {60, 33, 10, 39, 11, 0, 3, 13, 57, 16, 39, 2}, {50, 31, 6, 26, 40, 3, 0, 50, 30, 21, 29, 38}, {30, 41, 35, 29, 1, 13, 50, 0, 54, 13, 34, 15}, {29, 40, 52, 42, 54, 57, 30, 54, 0, 41, 19, 32}, {33, 51, 57, 48, 34, 16, 21, 13, 41, 0, 1, 43}, {55, 12, 45, 40, 5, 39, 29, 34, 19, 1, 0, 6}, {38, 7, 41, 42, 4, 2, 38, 15, 32, 43, 6, 0}}}, Expected: 139, Hidden: true, Timeout: 5000, Note: "twelve cities: 11! = 39,916,800 orderings would time out; 2^12 * 12 * 12 states do not"},
			{Input: map[string]interface{}{"dist": [][]int{{0, 100, 38, 11, 3, 76, 40, 55, 49, 68, 46, 17}, {93, 0, 25, 35, 57, 2, 29, 80, 59, 4, 14, 11}, {91, 64, 0, 54, 3, 66, 81, 94, 56, 46, 99, 8}, {27, 5, 76, 0, 48, 85, 23, 80, 28, 95, 47, 73}, {98, 48, 74, 37, 0, 85, 41, 74, 11, 61, 23, 92}, {62, 76, 58, 87, 83, 0, 21, 24, 23, 69, 42, 87}, {67, 26, 75, 15, 11, 13, 0, 55, 5, 73, 36, 74}, {36, 76, 43, 14, 48, 37, 70, 0, 40, 100, 59, 71}, {28, 34, 20, 14, 80, 16, 91, 64, 0, 31, 43, 70}, {19, 96, 76, 13, 50, 22, 58, 5, 8, 0, 81, 54}, {51, 3, 21, 29, 88, 2, 29, 95, 8, 69, 0, 57}, {96, 12, 45, 3, 49, 63, 25, 5, 10, 34, 60, 0}}}, Expected: 129, Hidden: true, Timeout: 5000, Note: "twelve cities, asymmetric, large costs: again too many orderings for brute force"},
		},
		TimeComplexity:  "O(2^n * n^2)",
		SpaceComplexity: "O(2^n * n)",
		StarterCode:     "def shortestTour(dist):\n    # Return the cost of the cheapest tour that starts and ends at city 0 and visits every city once\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "There are (n - 1)! orderings of the cities. When two partial routes visit the same set of cities and end at the same city, does the order they used to get there matter for what comes next?", ChapterRef: 20},
			{Level: 2, Type: "insight", Content: "No: the future only depends on which cities are already visited and where you are now. So the state is (set of visited cities, current city). Store the set as a bitmask with one bit per city; there are 2^n masks and n current cities, so 2^n * n states, and each is extended by trying every unvisited next city.", ChapterRef: 20},
			{Level: 3, Type: "plan", Content: "1. Make the table: best[mask][last] = cheapest path from city 0 over the cities in mask ending at last, infinity if unreachable.\n2. Start: best[1][0] = 0 (only city 0 visited, standing at 0).\n3. For each mask in increasing order, each last with a finite value, each nxt whose bit is not in mask: relax best[mask | (1 << nxt)][nxt] with best[mask][last] + dist[last][nxt].\n4. Close the loop: the answer is the minimum over last of best[full][last] + dist[last][0].", ChapterRef: 20},
			{Level: 4, Type: "skeleton", Content: "def shortestTour(dist):\n    n = len(dist)\n    INF = float(\"inf\")\n    best = [[INF] * n for _ in range(1 << n)]\n    best[____][0] = 0\n    for mask in range(1 << n):\n        for last in range(n):\n            if best[mask][last] == INF:\n                continue\n            for nxt in range(n):\n                if mask & (1 << ____):\n                    continue\n                new_mask = mask | ____\n                cost = best[mask][last] + dist[last][nxt]\n                if cost < best[new_mask][nxt]:\n                    best[new_mask][nxt] = cost\n    full = ____\n    return min(best[full][last] + ____ for last in range(n))", ChapterRef: 20},
		},
		Solution: Solution{
			Code:            "def shortestTour(dist):\n    n = len(dist)\n    INF = float(\"inf\")\n    best = [[INF] * n for _ in range(1 << n)]\n    best[1][0] = 0\n    for mask in range(1 << n):\n        for last in range(n):\n            if best[mask][last] == INF:\n                continue\n            for nxt in range(n):\n                if mask & (1 << nxt):\n                    continue\n                new_mask = mask | (1 << nxt)\n                cost = best[mask][last] + dist[last][nxt]\n                if cost < best[new_mask][nxt]:\n                    best[new_mask][nxt] = cost\n    full = (1 << n) - 1\n    return min(best[full][last] + dist[last][0] for last in range(n))",
			Explanation:     "Held-Karp is DP over subsets. A route's future depends only on the set of cities already visited and the city you are standing in, not on the order you visited them, so many orderings collapse into one state, best[mask][last]. Masks are processed in increasing order, which guarantees a state is final before it is extended, because extending only adds a bit and so always moves to a larger mask. The last step adds the cost of returning to city 0.",
			BruteForce:      "Try every ordering of cities 1 to n - 1 with itertools.permutations and add up the cost of each tour. It is correct but does (n - 1)! * n work: about 480 million city steps for n = 12 and many minutes in Python, which the hidden 12-city tests are there to reject.",
			KeyInsight:      "Orderings that visit the same cities and end at the same place are interchangeable for the rest of the tour, so remember only the best of them: the state (visited set as a bitmask, last city) replaces (n - 1)! orderings with 2^n * n states.",
			WhyItWorks:      "Claim: best[mask][last] is the minimum cost of a path that starts at city 0, visits exactly the cities in mask once each, and ends at last. A path to (mask, last) has a final edge from some previous city p, and the part before that edge is a path to (mask without last, p). Replacing that prefix by a cheaper one can only lower the total, so the best path to (mask, last) uses the best prefix, which is the recurrence. Because every transition goes from a mask to a strictly larger mask, iterating masks upward computes each state after all its predecessors. A tour is a path through all cities (mask = full) plus the edge back to 0, so minimising over last gives the optimum. There are 2^n * n states with n transitions each, O(2^n * n^2). Nobody knows a polynomial algorithm, because TSP is NP-hard.",
			CommonMistakes:  []string{"Forgetting the edge back to city 0, so the answer is the cheapest open path rather than a tour. Add dist[last][0] when closing.", "Starting from best[0][0] = 0 or forgetting that city 0 must be in the mask, which lets the path revisit city 0. Start from mask 1 (only bit 0 set).", "Testing the visited bit as mask & nxt instead of mask & (1 << nxt), which tests the wrong cities.", "Trying every permutation. It is correct but takes (n - 1)! steps and times out on 12 cities.", "Using the nearest-neighbour rule (always go to the closest unvisited city). It is a quick heuristic, not exact, and fails on the trap case."},
			TimeComplexity:  "O(2^n * n^2)",
			SpaceComplexity: "O(2^n * n)",
			Walkthrough: []WalkthroughStep{
				{Title: "Create the state table", Explanation: "best[mask][last] is the cheapest path from city 0 over exactly the cities in mask ending at last; infinity means unreachable. Only mask 1 (just city 0) with last = 0 starts at cost 0.", CodeSnippet: "INF = float(\"inf\")\nbest = [[INF] * n for _ in range(1 << n)]\nbest[1][0] = 0", LineStart: 3, LineEnd: 5},
				{Title: "Visit masks in increasing order", Explanation: "Every move adds one bit, so it goes to a larger mask. Going upward means a state is final before it is extended. Skip unreachable states.", CodeSnippet: "for mask in range(1 << n):\n    for last in range(n):\n        if best[mask][last] == INF:\n            continue", LineStart: 6, LineEnd: 9},
				{Title: "Extend to each unvisited city", Explanation: "For every city whose bit is not in mask, relax the state that adds it: the cost so far plus the edge from last to nxt.", CodeSnippet: "for nxt in range(n):\n    if mask & (1 << nxt):\n        continue\n    new_mask = mask | (1 << nxt)", LineStart: 10, LineEnd: 13},
				{Title: "Keep the cheaper path", Explanation: "Several paths reach the same (mask, nxt); store only the cheapest.", CodeSnippet: "cost = best[mask][last] + dist[last][nxt]\nif cost < best[new_mask][nxt]:\n    best[new_mask][nxt] = cost", LineStart: 14, LineEnd: 16},
				{Title: "Close the tour", Explanation: "With all bits set, add the edge from the last city back to city 0 and take the cheapest.", CodeSnippet: "full = (1 << n) - 1\nreturn min(best[full][last] + dist[last][0] for last in range(n))", LineStart: 17, LineEnd: 18},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why is a tiny n (here at most 12) a hint that an exponential algorithm is expected?", Answer: "TSP is NP-hard: no polynomial algorithm is known, so an exact answer has to be exponential in n. An interviewer who gives n at most 12 to 20 is telling you that an O(2^n * n^2) bitmask DP fits the limits, while a large n would call for an approximation such as nearest neighbour."},
			{Prompt: "How does the DP avoid the (n - 1)! orderings?", Answer: "It merges all orderings that visit the same set of cities and end at the same city, because the rest of the tour does not depend on the order used so far. It keeps only the cheapest of them, so there are 2^n * n states instead of (n - 1)! paths."},
			{Prompt: "The decision question 'is there a tour of cost at most L?' is in NP. Why?", Answer: "If someone hands you a tour, you can add up its n edges in O(n) and compare with L, so a proposed answer is quick to check. Finding such a tour is the hard part."},
		},
	},
}
