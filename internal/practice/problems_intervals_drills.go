package practice

import "math/rand"

// IntervalsDrills are the interval foundations: the one-line overlap test, a two-pointer walk over two
// sorted lists, the merge loop kept as a running number, the start/end sort
// that makes one running value enough (covered intervals), the sweep-line
// count, and sort-by-end greedy. They build up to Meeting Rooms, Merge
// Intervals, Insert Interval, Non-overlapping Intervals and Meeting Rooms II
// without repeating them. Intervals here are closed unless a statement says
// otherwise. They follow docs/pedagogy.md like any problem.
var IntervalsDrills = []*Problem{
	{
		ID:              "drill-intervals-overlap",
		Number:          0,
		Kind:            KindDrill,
		Order:           1,
		Title:           "Do Two Intervals Overlap?",
		Slug:            "do-two-intervals-overlap",
		Difficulty:      "Easy",
		Category:        "intervals",
		Tags:            []string{"Intervals", "Math", "Foundations"},
		RelatedChapters: []int{18},
		Description:     "You are given two intervals `a` and `b`, each written `[start, end]` with `start <= end`. Return `true` if they share at least one point, and `false` otherwise.\n\n**The intervals are closed**: `[start, end]` contains every point from `start` to `end`, both ends included. So `[1,3]` and `[3,5]` share the point 3 and **do** overlap (they touch), while `[1,3]` and `[4,6]` do not. The two intervals can be given in either order, and one can sit inside the other.\n\nThis is the one-line test every later interval problem is built on. Two intervals overlap exactly when the **later of the two starts** is not after the **earlier of the two ends**.",
		Constraints:     []string{"a.length == 2 and b.length == 2", "-1000000000 <= start <= end <= 1000000000 for both intervals", "Both intervals are closed"},
		Examples: []Example{
			{Input: "a = [1,3], b = [2,5]", Output: "true", Explanation: "The later start is 2 and the earlier end is 3. 2 <= 3, so the point 2 (or 3) is in both."},
			{Input: "a = [1,3], b = [3,5]", Output: "true", Explanation: "Touching counts for closed intervals: the later start is 3, the earlier end is 3, and 3 <= 3."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"a": []int{1, 3}, "b": []int{2, 5}}, Expected: true, Note: "example 1: a partial overlap"},
			{Input: map[string]interface{}{"a": []int{1, 3}, "b": []int{3, 5}}, Expected: true, Note: "example 2: touching at one point overlaps (closed intervals)"},
			{Input: map[string]interface{}{"a": []int{1, 2}, "b": []int{4, 6}}, Expected: false, Hidden: true, Note: "a gap between them"},
			{Input: map[string]interface{}{"a": []int{4, 6}, "b": []int{1, 2}}, Expected: false, Hidden: true, Note: "same gap with b first: a test that assumes a starts first breaks"},
			{Input: map[string]interface{}{"a": []int{1, 10}, "b": []int{3, 4}}, Expected: true, Hidden: true, Note: "b nested inside a"},
			{Input: map[string]interface{}{"a": []int{3, 4}, "b": []int{1, 10}}, Expected: true, Hidden: true, Note: "a nested inside b: only the later-start vs earlier-end test handles both nestings"},
			{Input: map[string]interface{}{"a": []int{2, 4}, "b": []int{1, 2}}, Expected: true, Hidden: true, Note: "touching with b first"},
			{Input: map[string]interface{}{"a": []int{5, 5}, "b": []int{5, 5}}, Expected: true, Hidden: true, Note: "two identical single points"},
			{Input: map[string]interface{}{"a": []int{1, 3}, "b": []int{4, 6}}, Expected: false, Hidden: true, Note: "adjacent integers but no shared point: 3 < 4"},
			{Input: map[string]interface{}{"a": []int{6, 9}, "b": []int{1, 5}}, Expected: false, Hidden: true, Note: "b entirely before a"},
		},
		TimeComplexity:  "O(1)",
		SpaceComplexity: "O(1)",
		StarterCode:     "def overlaps(a, b):\n    # Return True if the closed intervals a and b share a point\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "Suppose you slide b along the number line while a stays put. What has to be true about where b starts and where a ends, and also about where a starts and where b ends?"},
			{Level: 2, Type: "insight", Content: "They overlap when neither one is completely before the other. That is the same as: the later of the two starts is at most the earlier of the two ends. max(a_start, b_start) <= min(a_end, b_end) works for both orders and for nesting (Chapter 18, Intervals).", ChapterRef: 18},
			{Level: 3, Type: "plan", Content: "1. Find the later start: the larger of the two start values.\n2. Find the earlier end: the smaller of the two end values.\n3. They overlap exactly when the later start is less than or equal to the earlier end (use <= because the intervals are closed)."},
			{Level: 4, Type: "skeleton", Content: "def overlaps(a, b):\n    latest_start = max(____, ____)\n    earliest_end = min(____, ____)\n    return latest_start ____ earliest_end"},
		},
		Solution: Solution{
			Code:            "def overlaps(a, b):\n    latest_start = max(a[0], b[0])\n    earliest_end = min(a[1], b[1])\n    return latest_start <= earliest_end",
			Explanation:     "Two closed intervals overlap exactly when the later start does not pass the earlier end. The test needs no sorting and no case analysis on which interval comes first or whether one is nested. Every later drill and the Meeting Rooms, Merge Intervals and Non-overlapping Intervals problems use this test, often written as 'next.start <= current.end' once the list is sorted.",
			BruteForce:      "List the integer points of each interval and check whether the two sets share one, or write out the cases (a before b, b before a, a inside b, b inside a, partial overlap each way). The first is O(length) and wrong for non-integer points; the second is four or five branches where one comparison would do.",
			KeyInsight:      "The overlap of two intervals, if any, is [later start, earlier end]. It is non-empty exactly when that candidate interval has start <= end, so there is nothing else to check.",
			WhyItWorks:      "Any point in both intervals is at least a_start and b_start, so at least max(starts), and at most a_end and b_end, so at most min(ends). So a shared point exists only if max(starts) <= min(ends). Conversely, if max(starts) <= min(ends), the point max(starts) is at least both starts and at most both ends, so it is in both intervals. The test is true exactly when a shared point exists, for every arrangement of the two intervals.",
			CommonMistakes:  []string{"Checking only one ordering, such as `a[0] <= b[0] <= a[1]` ('b starts inside a'). That misses b starting before a, and the nested case where a starts inside b. Use max(starts) <= min(ends), which covers every arrangement.", "Using `<` instead of `<=`. With closed intervals [1,3] and [3,5] share the point 3, so touching must count as overlapping. (Half-open intervals such as Meeting Rooms use `<`.)", "Checking only `a[1] >= b[0]`. That is true for every b that starts before a ends, even when b also ended before a started."},
			TimeComplexity:  "O(1): a constant number of comparisons",
			SpaceComplexity: "O(1)",
			Walkthrough: []WalkthroughStep{
				{Title: "Find the later start", Explanation: "Whichever interval starts later decides where any shared stretch could begin. For [1,3] and [2,5] that is 2.", CodeSnippet: "latest_start = max(a[0], b[0])", LineStart: 2, LineEnd: 2},
				{Title: "Find the earlier end", Explanation: "Whichever interval ends first decides where the shared stretch must stop. For [1,3] and [2,5] that is 3.", CodeSnippet: "earliest_end = min(a[1], b[1])", LineStart: 3, LineEnd: 3},
				{Title: "Compare them", Explanation: "If the later start is not after the earlier end, the stretch [2,3] exists, so the intervals overlap. Equal values (touching) count because the intervals are closed.", CodeSnippet: "return latest_start <= earliest_end", LineStart: 4, LineEnd: 4},
			},
			Alternatives: []AltSolution{
				{Name: "Ordering by cases", Code: "def overlaps(a, b):\n    if a[0] > b[0]:\n        a, b = b, a\n    return b[0] <= a[1]", TimeComplexity: "O(1)", SpaceComplexity: "O(1)", Explanation: "Swap so that a starts first, then the intervals overlap exactly when b starts at or before a ends. It is the same test seen from one side; the max/min version needs no swap."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why does `a[0] <= b[0] <= a[1]` fail even though it looks like 'b starts inside a'?", Answer: "It only describes one arrangement. If b starts before a (b = [1,10], a = [3,4]) or a starts inside b, the expression is false while the intervals overlap. Either test both directions or, simpler, compare max(starts) with min(ends)."},
			{Prompt: "What changes if the intervals are half-open, [start, end)?", Answer: "Touching intervals stop overlapping: [1,3) and [3,5) share no point. The test becomes max(starts) < min(ends), with a strict inequality. Meeting Rooms uses this version."},
		},
	},
	{
		ID:              "drill-interval-list-intersection",
		Number:          986,
		Kind:            KindDrill,
		Order:           2,
		Title:           "Intersection of Two Interval Lists",
		Slug:            "interval-list-intersections",
		Difficulty:      "Medium",
		Category:        "intervals",
		Tags:            []string{"Intervals", "Two Pointers", "Foundations"},
		RelatedChapters: []int{18},
		Description:     "You are given two lists of **closed** intervals, `firstList` and `secondList`. Inside each list the intervals are sorted by start and are pairwise disjoint (no two intervals in the same list share a point). A closed interval `[a, b]` contains every point from `a` to `b`, both ends included, so `[1,3]` and `[3,5]` meet at the single point 3.\n\nReturn every non-empty intersection between an interval of the first list and an interval of the second, as a list of `[start, end]` pairs sorted by start. A single shared point is the interval `[p, p]` and must be included.\n\nUse two pointers, one per list. Intersect the two current intervals if they overlap, then advance the pointer of the interval that **ends first**: it cannot overlap anything further along in the other list.",
		Constraints:     []string{"0 <= firstList.length, secondList.length <= 50000", "firstList[i].length == secondList[j].length == 2", "0 <= start <= end <= 1000000000 for every interval", "Each list is sorted and its intervals are disjoint; all intervals are closed"},
		Examples: []Example{
			{Input: "firstList = [[1,3],[5,7]], secondList = [[2,6]]", Output: "[[2,3],[5,6]]", Explanation: "[2,6] overlaps [1,3] on [2,3] and [5,7] on [5,6]. Both pieces are reported."},
			{Input: "firstList = [[1,3]], secondList = [[3,5]]", Output: "[[3,3]]", Explanation: "The closed intervals touch at 3, which is a one-point intersection."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"firstList": [][]int{{1, 3}, {5, 7}}, "secondList": [][]int{{2, 6}}}, Expected: [][]int{{2, 3}, {5, 6}}, Note: "example 1: one interval cuts two"},
			{Input: map[string]interface{}{"firstList": [][]int{{1, 3}}, "secondList": [][]int{{3, 5}}}, Expected: [][]int{{3, 3}}, Note: "example 2: touching gives a one-point intersection"},
			{Input: map[string]interface{}{"firstList": [][]int{{0, 2}, {5, 10}, {13, 23}, {24, 25}}, "secondList": [][]int{{1, 5}, {8, 12}, {15, 24}, {25, 26}}}, Expected: [][]int{{1, 2}, {5, 5}, {8, 10}, {15, 23}, {24, 24}, {25, 25}}, Hidden: true, Note: "mixed overlaps and three single-point touches"},
			{Input: map[string]interface{}{"firstList": [][]int{{1, 3}, {5, 9}}, "secondList": [][]int{}}, Expected: [][]int{}, Hidden: true, Note: "one list empty"},
			{Input: map[string]interface{}{"firstList": [][]int{}, "secondList": [][]int{}}, Expected: [][]int{}, Hidden: true, Note: "both lists empty"},
			{Input: map[string]interface{}{"firstList": [][]int{{1, 2}}, "secondList": [][]int{{3, 4}}}, Expected: [][]int{}, Hidden: true, Note: "disjoint lists: nothing to report"},
			{Input: map[string]interface{}{"firstList": [][]int{{1, 10}}, "secondList": [][]int{{2, 3}, {5, 6}, {8, 9}}}, Expected: [][]int{{2, 3}, {5, 6}, {8, 9}}, Hidden: true, Note: "one long interval contains three: advancing both pointers would lose two"},
			{Input: map[string]interface{}{"firstList": [][]int{{1, 2}, {4, 5}}, "secondList": [][]int{{1, 2}, {4, 5}}}, Expected: [][]int{{1, 2}, {4, 5}}, Hidden: true, Note: "identical lists"},
			{Input: map[string]interface{}{"firstList": [][]int{{1, 4}, {6, 8}}, "secondList": [][]int{{2, 4}, {7, 9}}}, Expected: [][]int{{2, 4}, {7, 8}}, Hidden: true, Note: "equal ends: either pointer may advance"},
			{Input: map[string]interface{}{"firstList": [][]int{{3, 5}, {9, 20}}, "secondList": [][]int{{4, 5}, {7, 10}, {11, 12}, {14, 15}, {16, 20}}}, Expected: [][]int{{4, 5}, {9, 10}, {11, 12}, {14, 15}, {16, 20}}, Hidden: true, Note: "a long interval of the first list meets four of the second"},
			{Input: map[string]interface{}{"firstList": itdStepped(40000, 0, 5), "secondList": itdStepped(40000, 3, 8)}, Expected: itdStepped(40000, 3, 5), Hidden: true, Timeout: 5000, Note: "40000 intervals in each list, each meeting one of the other: intersecting every pair is 1.6 * 10^9 checks and runs out of time; walking both lists with two pointers is O(n + m)"},
		},
		TimeComplexity:  "O(n + m)",
		SpaceComplexity: "O(1)",
		StarterCode:     "def intervalIntersection(firstList, secondList):\n    # Return the intersections of the two sorted lists of closed intervals\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "If the two current intervals do not overlap, which pointer can you safely move? And if they do overlap, after you record the shared piece, which interval has nothing left to offer?"},
			{Level: 2, Type: "insight", Content: "The interval that ends first cannot overlap anything later in the other list, because the later intervals there start even further right. So test the current pair with the overlap test from the first drill (max(starts) <= min(ends)), record the shared piece if there is one, and then advance the pointer of the interval with the smaller end. This is the two-pointers merge shape (Chapter 3) applied to intervals (Chapter 18).", ChapterRef: 18},
			{Level: 3, Type: "plan", Content: "1. Start one pointer at the front of each list.\n2. While both pointers are in range, compute start = max of the two starts and end = min of the two ends.\n3. Record: if start <= end, add [start, end] to the result.\n4. Advance: move the pointer of the interval with the smaller end (either one on a tie).\n5. Return the result."},
			{Level: 4, Type: "skeleton", Content: "def intervalIntersection(firstList, secondList):\n    result = []\n    i = j = 0\n    while i < len(firstList) and j < len(secondList):\n        start = max(firstList[i][0], secondList[j][0])\n        end = min(firstList[i][1], secondList[j][1])\n        if ____:\n            result.append([start, end])\n        if firstList[i][1] < ____:\n            i += 1\n        else:\n            j += 1\n    return result"},
		},
		Solution: Solution{
			Code:            "def intervalIntersection(firstList, secondList):\n    result = []\n    i = j = 0\n    while i < len(firstList) and j < len(secondList):\n        start = max(firstList[i][0], secondList[j][0])\n        end = min(firstList[i][1], secondList[j][1])\n        if start <= end:\n            result.append([start, end])\n        if firstList[i][1] < secondList[j][1]:\n            i += 1\n        else:\n            j += 1\n    return result",
			Explanation:     "Two pointers walk the two sorted lists like the merge step of merge sort. At each pair, the overlap test from Do Two Intervals Overlap? decides whether to record [max start, min end]; the interval that ends first is then finished and its pointer moves on. It is the first time a sorted order does the work for you: no sorting is needed because both lists already are. Later drills sort a single list and then use the same 'what is the current interval's end?' reasoning (Total Covered Length, Merge Intervals).",
			BruteForce:      "Compare every interval of the first list with every interval of the second: O(n * m) pairs, most of which cannot overlap. The waste is ignoring that both lists are sorted, so once an interval is behind the other list's current position it can never match again.",
			KeyInsight:      "Whichever of the two current intervals ends first is finished: everything later in the other list starts after that end, so it cannot meet the finished interval. Dropping it never loses an intersection, and every step drops one interval.",
			WhyItWorks:      "Invariant: every intersection involving an interval before position i in the first list or before j in the second has already been recorded. Take the current pair. If it overlaps, [max start, min end] is its intersection and is recorded once. The interval with the smaller end, say firstList[i], cannot overlap any secondList[j'] with j' > j: since the second list is sorted and disjoint, those start after secondList[j] ends, which is at or after firstList[i] ends. So its pointer can advance without losing anything; on a tie either one may advance, because the other one then yields an empty pair or the next pair. Each step advances a pointer, so there are at most n + m steps. Results come out sorted by start because both lists are walked left to right.",
			CommonMistakes:  []string{"Advancing both pointers every step. When one interval spans several intervals of the other list (the [1,10] test), the later ones are skipped. Advance only the pointer of the interval that ends first.", "Using `start < end` and dropping one-point intersections. The intervals are closed, so [1,3] and [3,5] meet at [3,3]. Use `start <= end`.", "Advancing the pointer of the interval that starts first (or the larger end). A long interval is then dropped while it still overlaps later ones. Compare the ends.", "Appending [start, end] without checking start <= end, which reports an inverted pair for disjoint intervals."},
			TimeComplexity:  "O(n + m): each step advances one pointer",
			SpaceComplexity: "O(1) extra beyond the output",
			Walkthrough: []WalkthroughStep{
				{Title: "Set up two pointers", Explanation: "One pointer per list, both at the front. The result starts empty.", CodeSnippet: "result = []\ni = j = 0", LineStart: 2, LineEnd: 3},
				{Title: "Intersect the current pair", Explanation: "The shared piece, if any, starts at the later start and ends at the earlier end. For [1,3] and [2,6] that is [2,3].", CodeSnippet: "start = max(firstList[i][0], secondList[j][0])\nend = min(firstList[i][1], secondList[j][1])", LineStart: 5, LineEnd: 6},
				{Title: "Record it when non-empty", Explanation: "start <= end means the pieces share at least one point (touching included).", CodeSnippet: "if start <= end:\n    result.append([start, end])", LineStart: 7, LineEnd: 8},
				{Title: "Advance the one that ends first", Explanation: "That interval cannot meet anything later in the other list, so move its pointer. On a tie the else branch moves j; the next pair then comes out empty or valid.", CodeSnippet: "if firstList[i][1] < secondList[j][1]:\n    i += 1\nelse:\n    j += 1", LineStart: 9, LineEnd: 12},
			},
			Alternatives: []AltSolution{
				{Name: "Check every pair", TooSlow: true, Code: "def intervalIntersection(firstList, secondList):\n    result = []\n    for a in firstList:\n        for b in secondList:\n            start = max(a[0], b[0])\n            end = min(a[1], b[1])\n            if start <= end:\n                result.append([start, end])\n    return result", TimeComplexity: "O(n * m)", SpaceComplexity: "O(1) extra beyond the output", Explanation: "Intersect every pair and keep the non-empty ones. Because both lists are sorted and disjoint the output is already in order, but most of the n * m comparisons are wasted."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why is it safe to advance the pointer of the interval that ends first?", Answer: "Every interval after the current one in the other list starts after that list's current interval ends, which is at or after the first interval's end. So the finished interval cannot overlap any of them, and no intersection is lost."},
			{Prompt: "What changes if the intervals are half-open, [start, end)?", Answer: "Touching intervals no longer meet, so record only when start < end. Nothing else changes: the interval that ends first is still the finished one."},
		},
	},
	{
		ID:              "drill-total-covered-length",
		Number:          0,
		Kind:            KindDrill,
		Order:           3,
		Title:           "Total Covered Length",
		Slug:            "total-covered-length",
		Difficulty:      "Easy",
		Category:        "intervals",
		Tags:            []string{"Intervals", "Sorting", "Greedy", "Foundations"},
		RelatedChapters: []int{18},
		Description:     "You are given an unsorted list of **closed** intervals `[start, end]` (both ends included, so `[1,3]` and `[3,5]` touch at 3). Return the total length of the number line that the intervals cover. Where intervals overlap, count that stretch only once. The length of `[start, end]` is `end - start`, so a single point has length 0 and `[1,3]` with `[3,5]` cover length 4.\n\nSort by start, then keep one **current** interval, the one that could still grow. If the next interval starts at or before the current end, it overlaps: extend the current end to the larger of the two ends. Otherwise the current interval is final: add its length and start a new current interval. This is the merge step of Merge Intervals, with a number as output instead of a list.",
		Constraints:     []string{"0 <= intervals.length <= 100000", "intervals[i].length == 2", "-1000000000 <= start <= end <= 1000000000", "Intervals are closed and may be given in any order"},
		Examples: []Example{
			{Input: "intervals = [[1,3],[2,6],[8,10],[15,18]]", Output: "10", Explanation: "[1,3] and [2,6] merge to [1,6] (length 5). Then [8,10] adds 2 and [15,18] adds 3."},
			{Input: "intervals = [[1,3],[3,5]]", Output: "4", Explanation: "They touch at 3, so they form one block [1,5] of length 4."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"intervals": [][]int{{1, 3}, {2, 6}, {8, 10}, {15, 18}}}, Expected: 10, Note: "example 1: one merge and two separate intervals"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 3}, {3, 5}}}, Expected: 4, Note: "example 2: touching intervals form one block"},
			{Input: map[string]interface{}{"intervals": [][]int{}}, Expected: 0, Hidden: true, Note: "empty list"},
			{Input: map[string]interface{}{"intervals": [][]int{{2, 7}}}, Expected: 5, Hidden: true, Note: "one interval"},
			{Input: map[string]interface{}{"intervals": [][]int{{8, 10}, {1, 3}, {2, 6}}}, Expected: 7, Hidden: true, Note: "unsorted: sorting by start is required"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 10}, {2, 3}, {4, 5}}}, Expected: 9, Hidden: true, Note: "nested intervals: the end must be max(end, new end), not the new end"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 2}, {4, 6}, {9, 10}}}, Expected: 4, Hidden: true, Note: "no overlaps: the lengths simply add"},
			{Input: map[string]interface{}{"intervals": [][]int{{5, 5}, {5, 5}}}, Expected: 0, Hidden: true, Note: "single points have length 0"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 4}, {1, 4}}}, Expected: 3, Hidden: true, Note: "identical intervals count once"},
			{Input: map[string]interface{}{"intervals": [][]int{{-5, -1}, {-3, 2}}}, Expected: 7, Hidden: true, Note: "negative coordinates"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 5}, {2, 3}, {4, 8}, {7, 9}, {20, 21}}}, Expected: 9, Hidden: true, Note: "a chain of overlaps where an inner interval sits inside the current one"},
		},
		TimeComplexity:  "O(n log n)",
		SpaceComplexity: "O(1)",
		StarterCode:     "def coveredLength(intervals):\n    # Return the total length covered by the closed intervals\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "If two intervals overlap, what single interval covers both? What would you need to remember while you scan so you can decide whether the next interval joins it?"},
			{Level: 2, Type: "insight", Content: "After sorting by start, the next interval can only overlap the block you are building: it starts no earlier than the block's start. Keep the block as a current start and current end. An interval that starts at or before the current end extends the block to max(current end, its end); otherwise the block is finished (Chapter 18, Intervals; the max is the greedy extension of Chapter 17).", ChapterRef: 18},
			{Level: 3, Type: "plan", Content: "1. Return 0 for an empty list, then sort by start.\n2. Start the current interval at the first one; total is 0.\n3. For each next interval: if its start <= current end, extend the current end to the larger of the two ends.\n4. Otherwise add the current length (end - start) to the total and make this interval current.\n5. After the loop add the last current interval's length and return."},
			{Level: 4, Type: "skeleton", Content: "def coveredLength(intervals):\n    if not intervals:\n        return 0\n    intervals = sorted(intervals)\n    total = 0\n    cur_start, cur_end = intervals[0]\n    for start, end in intervals[1:]:\n        if start <= ____:\n            cur_end = max(____, end)\n        else:\n            total += ____ - cur_start\n            cur_start, cur_end = start, end\n    return total + ____ - cur_start"},
		},
		Solution: Solution{
			Code:            "def coveredLength(intervals):\n    if not intervals:\n        return 0\n    intervals = sorted(intervals)\n    total = 0\n    cur_start, cur_end = intervals[0]\n    for start, end in intervals[1:]:\n        if start <= cur_end:\n            cur_end = max(cur_end, end)\n        else:\n            total += cur_end - cur_start\n            cur_start, cur_end = start, end\n    return total + cur_end - cur_start",
			Explanation:     "Sort by start and keep one current interval, the only interval that could still grow. It is the merge loop of Merge Intervals reduced to its state: a current start and a current end. After this drill, Merge Intervals is the same loop with `merged.append` and `merged[-1][1] = max(...)` in place of the running total, and Insert Interval splits it into three phases.",
			BruteForce:      "Mark every integer unit [x, x + 1) covered by each interval in a set and count the set. That is O(total length), which is enormous when coordinates reach 10^9, and it only works for integer endpoints. The waste is walking points when only the endpoints matter.",
			KeyInsight:      "Once sorted by start, an interval either overlaps the block being built or starts beyond it forever, since every later start is at least as large. So one current block suffices, and it only ever needs its end updated, with a max because a nested interval must not shrink it.",
			WhyItWorks:      "Invariant: before reading interval k, `total` is the covered length of all finished blocks, which all end before cur_start, and [cur_start, cur_end] is the union of every interval read so far that is connected to the block. Sorting by start means the next interval starts at or after cur_start, so it overlaps the union exactly when start <= cur_end (closed: touching joins). If so, the union's right edge becomes max(cur_end, end). If not, every later interval starts at or after this start, which is after cur_end, so the block is final and its length is added once. The last block is added after the loop. Overlaps are never counted twice because each point belongs to exactly one block.",
			CommonMistakes:  []string{"Not sorting. For [[8,10],[1,3],[2,6]] the scan treats [1,3] as starting a new block after [8,10] and miscounts. Sort by start first.", "Setting `cur_end = end` instead of `max(cur_end, end)`. For [[1,10],[2,3],[4,5]] the block shrinks to 3 and [4,5] is counted as a separate piece; a nested interval must not shorten the block.", "Adding up the lengths of all the intervals. That counts overlapping stretches several times ([1,3] and [2,6] would give 6, not 5).", "Forgetting to add the final current block after the loop, so the last stretch is never counted."},
			TimeComplexity:  "O(n log n): sorting dominates, the scan is O(n)",
			SpaceComplexity: "O(1) extra beyond the sorted copy",
			Walkthrough: []WalkthroughStep{
				{Title: "Sort by start", Explanation: "After sorting, every later interval starts at or after the current one, so only the block being built can overlap the next interval.", CodeSnippet: "intervals = sorted(intervals)", LineStart: 4, LineEnd: 4},
				{Title: "Start the current block", Explanation: "The first interval is the current block; nothing has been finished yet.", CodeSnippet: "total = 0\ncur_start, cur_end = intervals[0]", LineStart: 5, LineEnd: 6},
				{Title: "Extend the block on overlap", Explanation: "If the next start is at or before cur_end, the intervals overlap or touch. The block's end becomes the larger end, so a nested interval changes nothing.", CodeSnippet: "if start <= cur_end:\n    cur_end = max(cur_end, end)", LineStart: 8, LineEnd: 9},
				{Title: "Finish the block on a gap", Explanation: "A start beyond cur_end can never be joined by later intervals, so add the block's length and begin a new block here.", CodeSnippet: "total += cur_end - cur_start\ncur_start, cur_end = start, end", LineStart: 11, LineEnd: 12},
				{Title: "Add the last block", Explanation: "The loop ends with one unfinished block still current.", CodeSnippet: "return total + cur_end - cur_start", LineStart: 13, LineEnd: 13},
			},
			Alternatives: []AltSolution{
				{Name: "Count covered unit cells", Code: "def coveredLength(intervals):\n    covered = set()\n    for start, end in intervals:\n        for x in range(start, end):\n            covered.add(x)\n    return len(covered)", TimeComplexity: "O(total length)", SpaceComplexity: "O(total length)", Explanation: "For integer endpoints, the covered length is the number of unit cells [x, x + 1) that some interval contains. It is correct but its cost depends on the coordinate values, not on the number of intervals."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why use `start <= cur_end` here, and would `<` change the answer?", Answer: "For this question both give the same number: touching blocks [1,3] and [3,5] add 2 + 2 = 4 either way. The distinction matters when you return the merged intervals (Merge Intervals) or count the blocks, where touching closed intervals must merge."},
			{Prompt: "What if the list were already sorted by start?", Answer: "Skip the sort and the loop is O(n). The sort is the only reason for the O(n log n); the scan itself never looks back."},
		},
	},
	{
		ID:              "drill-remove-covered-intervals",
		Number:          1288,
		Kind:            KindDrill,
		Order:           4,
		Title:           "Remove Covered Intervals",
		Slug:            "remove-covered-intervals",
		Difficulty:      "Medium",
		Category:        "intervals",
		Tags:            []string{"Intervals", "Sorting", "Greedy", "Foundations"},
		RelatedChapters: []int{18},
		Description:     "You are given a list of **distinct closed** intervals `[start, end]` (both ends included). An interval `[a, b]` is **covered** by `[c, d]` if `c <= a` and `b <= d`: it lies inside the other one, and sharing a start or an end counts. Touching or partly overlapping is **not** covered, for example `[1,3]` and `[3,5]`.\n\nRemove every interval that is covered by some other interval and return how many intervals remain.\n\nSort so a covering interval always comes first: by start **ascending**, and for equal starts by end **descending**. Then scan once with one number, the largest end seen so far. An interval whose end is not beyond that number is covered by an earlier interval; otherwise it stays and raises the number.",
		Constraints:     []string{"0 <= intervals.length <= 100000", "intervals[i].length == 2", "0 <= start < end <= 100000", "All intervals are distinct and closed"},
		Examples: []Example{
			{Input: "intervals = [[1,4],[3,6],[2,8]]", Output: "2", Explanation: "[3,6] lies inside [2,8] (2 <= 3 and 6 <= 8), so it is removed. [1,4] and [2,8] remain."},
			{Input: "intervals = [[1,5],[3,5]]", Output: "1", Explanation: "[3,5] is covered by [1,5]: 1 <= 3 and 5 <= 5. A shared end counts."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"intervals": [][]int{{1, 4}, {3, 6}, {2, 8}}}, Expected: 2, Note: "example 1: [3,6] is covered by [2,8]"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 5}, {3, 5}}}, Expected: 1, Note: "example 2: a shared end is covered"},
			{Input: map[string]interface{}{"intervals": [][]int{}}, Expected: 0, Hidden: true, Note: "empty list"},
			{Input: map[string]interface{}{"intervals": [][]int{{2, 9}}}, Expected: 1, Hidden: true, Note: "one interval"},
			{Input: map[string]interface{}{"intervals": [][]int{{3, 6}, {1, 4}, {2, 8}}}, Expected: 2, Hidden: true, Note: "unsorted input"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 2}, {1, 4}, {1, 3}}}, Expected: 1, Hidden: true, Note: "equal starts: the longest comes first, so sorting ends ascending counts 3"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 3}, {3, 5}}}, Expected: 2, Hidden: true, Note: "touching is not covered"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 10}, {2, 5}, {3, 4}, {6, 9}}}, Expected: 1, Hidden: true, Note: "one big interval covers all the others"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 10}, {2, 5}, {3, 7}}}, Expected: 1, Hidden: true, Note: "[3,7] is covered by [1,10] even though the previous interval [2,5] ends before 7: compare with the largest end, not the previous one"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 2}, {3, 4}, {5, 6}}}, Expected: 3, Hidden: true, Note: "disjoint intervals all remain"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 4}, {2, 3}, {2, 5}, {4, 6}}}, Expected: 3, Hidden: true, Note: "[2,3] is covered by [1,4]; the other three stay"},
			{Input: map[string]interface{}{"intervals": itdNested(18000)}, Expected: 36000, Hidden: true, Timeout: 5000, Note: "72000 intervals in 18000 groups of four, two of which stay per group: comparing every pair is about 5 * 10^9 checks and runs out of time; sorting by start (then longer first) and tracking the furthest end is O(n log n)"},
		},
		TimeComplexity:  "O(n log n)",
		SpaceComplexity: "O(1)",
		StarterCode:     "def removeCoveredIntervals(intervals):\n    # Return how many intervals remain after removing covered ones\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "If you could see the intervals in an order where a covering interval is always met before the ones it covers, what single number would tell you whether the current interval is covered?"},
			{Level: 2, Type: "insight", Content: "Sort by start ascending. Any interval that could cover the current one starts at or before it, so it is already behind you. The current one is covered exactly when some earlier end is at least its end, so only the largest end so far matters. For equal starts put the longer interval first, otherwise a short one is kept before the long one that covers it (Chapter 18, Intervals).", ChapterRef: 18},
			{Level: 3, Type: "plan", Content: "1. Sort by start ascending and, for equal starts, by end descending.\n2. Keep a count of remaining intervals and the furthest end seen so far (start at 0).\n3. For each interval, if its end is greater than the furthest end, it is not covered: count it and update the furthest end.\n4. Otherwise it is covered by an earlier interval: skip it.\n5. Return the count."},
			{Level: 4, Type: "skeleton", Content: "def removeCoveredIntervals(intervals):\n    intervals = sorted(intervals, key=lambda iv: (iv[0], ____))\n    remaining = 0\n    furthest_end = 0\n    for start, end in intervals:\n        if end ____ furthest_end:\n            remaining += 1\n            furthest_end = ____\n    return remaining"},
		},
		Solution: Solution{
			Code:            "def removeCoveredIntervals(intervals):\n    intervals = sorted(intervals, key=lambda iv: (iv[0], -iv[1]))\n    remaining = 0\n    furthest_end = 0\n    for start, end in intervals:\n        if end > furthest_end:\n            remaining += 1\n            furthest_end = end\n    return remaining",
			Explanation:     "Sorting by start puts every possible coverer before the interval it covers, so one running number, the furthest end so far, answers 'is this interval covered?'. The end-descending tie-break matters only for equal starts. This builds on Total Covered Length (sort by start, track one end) but uses a different test: here an interval is dropped when its end does not exceed the furthest end, where there an overlap extended the block. It is also a warm-up for Non-overlapping Intervals, which adds a sort by end.",
			BruteForce:      "For every interval check whether any other interval covers it: O(n^2) comparisons. The waste is comparing against intervals that start after it, which can never cover it.",
			KeyInsight:      "After sorting by start (ties: longer first), everything that could cover the current interval is behind it, and the interval is covered exactly when the maximum end behind it is at least its end.",
			WhyItWorks:      "Invariant: furthest_end is the largest end among all intervals read so far, and the count is the number of uncovered intervals among them. Take the next interval [s, e]. Every interval read before it has start <= s (ascending sort), and an earlier interval with the same start has an end >= e (descending tie-break). So an earlier interval covers [s, e] exactly when its end is >= e, which happens exactly when furthest_end >= e. Later intervals cannot cover it: they start at or after s, and a later one with the same start has a smaller or equal end, which would make it covered by [s, e] rather than the reverse. Intervals are distinct, so equal starts imply different ends. So 'e > furthest_end' is true exactly when the interval is uncovered.",
			CommonMistakes:  []string{"Sorting by start only, or with ends ascending. For [[1,2],[1,4],[1,3]] the short [1,2] is read first and kept, then [1,3] and [1,4] each look new, giving 3 instead of 1. Sort by end descending for equal starts.", "Using `end >= furthest_end` so a shared end looks uncovered. [3,5] after [1,5] has end 5 equal to furthest_end 5 but is covered; use a strict `>`.", "Comparing with the previous interval's end instead of the largest end so far. For [[1,10],[2,5],[3,7]], [3,7] is covered by [1,10] but not by [2,5]. Keep the running maximum.", "Not sorting at all, or treating touching intervals like [1,3] and [3,5] as covered. Covered means inside the other, not just meeting it."},
			TimeComplexity:  "O(n log n): sorting dominates",
			SpaceComplexity: "O(1) extra beyond the sorted copy",
			Walkthrough: []WalkthroughStep{
				{Title: "Sort so coverers come first", Explanation: "Start ascending puts any interval that could cover the current one behind it. For equal starts the longer interval goes first, hence the negated end.", CodeSnippet: "intervals = sorted(intervals, key=lambda iv: (iv[0], -iv[1]))", LineStart: 2, LineEnd: 2},
				{Title: "Track the furthest end", Explanation: "One number summarises everything behind the current interval: the largest end. Ends are at least 1, so 0 means nothing seen yet.", CodeSnippet: "remaining = 0\nfurthest_end = 0", LineStart: 3, LineEnd: 4},
				{Title: "Keep the uncovered ones", Explanation: "If the end passes the furthest end, no earlier interval reaches it, so it is not covered: count it and raise the furthest end.", CodeSnippet: "if end > furthest_end:\n    remaining += 1\n    furthest_end = end", LineStart: 6, LineEnd: 8},
				{Title: "Skip the covered ones", Explanation: "If the end does not pass the furthest end, an earlier interval started no later and ends no earlier, so it covers this one. Nothing changes.", CodeSnippet: "return remaining", LineStart: 9, LineEnd: 9},
			},
			Alternatives: []AltSolution{
				{Name: "Compare every pair", TooSlow: true, Code: "def removeCoveredIntervals(intervals):\n    remaining = 0\n    for i, (a, b) in enumerate(intervals):\n        covered = False\n        for j, (c, d) in enumerate(intervals):\n            if i != j and c <= a and b <= d:\n                covered = True\n        if not covered:\n            remaining += 1\n    return remaining", TimeComplexity: "O(n^2)", SpaceComplexity: "O(1)", Explanation: "Check each interval against every other. It follows the definition directly; the sort makes one number enough."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why must equal starts be ordered by end descending?", Answer: "With a tie on start the longer interval covers the shorter one, so it must be read first for the shorter one to find a furthest end that reaches it. In ascending order the short one would be kept first."},
			{Prompt: "Why is comparing with the largest end so far correct, not the previous interval's end?", Answer: "The coverer may be several steps back (a long interval followed by shorter, nested ones). The running maximum remembers it; the previous interval might be short."},
		},
	},
	{
		ID:              "drill-max-overlap-closed",
		Number:          0,
		Kind:            KindDrill,
		Order:           5,
		Title:           "Most Intervals at One Point",
		Slug:            "most-intervals-at-one-point",
		Difficulty:      "Medium",
		Category:        "intervals",
		Tags:            []string{"Intervals", "Sweep Line", "Sorting", "Foundations"},
		RelatedChapters: []int{18},
		Description:     "You are given a list of **closed** intervals `[start, end]` (both ends included, so `[1,3]` and `[3,5]` both contain the point 3). Return the largest number of intervals that contain one common point. For an empty list return 0.\n\nUse a **sweep line**. Turn each interval into two events: `+1` at its start and `-1` at its end. Sort the events by time and walk through them keeping a running count of open intervals; the answer is the highest count seen. The one subtle choice is a tie, an event at the same time as another. Because the intervals are closed, an interval that starts at time t is still open at t for one that ends at t, so **starts must come before ends at the same time**.\n\nThis is the closed version; Meeting Rooms II treats intervals as half-open, where the tie order flips.",
		Constraints:     []string{"0 <= intervals.length <= 100000", "intervals[i].length == 2", "-1000000000 <= start <= end <= 1000000000", "All intervals are closed"},
		Examples: []Example{
			{Input: "intervals = [[1,4],[2,5],[7,9]]", Output: "2", Explanation: "Times 2 to 4 are inside both [1,4] and [2,5]. [7,9] is alone."},
			{Input: "intervals = [[1,3],[3,5]]", Output: "2", Explanation: "The closed intervals share the point 3, so two are open at once there."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"intervals": [][]int{{1, 4}, {2, 5}, {7, 9}}}, Expected: 2, Note: "example 1: two overlap, one is alone"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 3}, {3, 5}}}, Expected: 2, Note: "example 2: touching closed intervals overlap at a point"},
			{Input: map[string]interface{}{"intervals": [][]int{}}, Expected: 0, Hidden: true, Note: "empty list"},
			{Input: map[string]interface{}{"intervals": [][]int{{4, 8}}}, Expected: 1, Hidden: true, Note: "one interval"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 10}, {2, 9}, {3, 8}}}, Expected: 3, Hidden: true, Note: "fully nested intervals all overlap"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 2}, {4, 5}}}, Expected: 1, Hidden: true, Note: "disjoint intervals never overlap"},
			{Input: map[string]interface{}{"intervals": [][]int{{2, 3}, {2, 3}, {2, 3}}}, Expected: 3, Hidden: true, Note: "identical intervals all count"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 2}, {2, 3}, {3, 4}}}, Expected: 2, Hidden: true, Note: "a touching chain: at most two at a time, never three"},
			{Input: map[string]interface{}{"intervals": [][]int{{5, 5}, {5, 5}}}, Expected: 2, Hidden: true, Note: "two single points at the same spot"},
			{Input: map[string]interface{}{"intervals": [][]int{{6, 9}, {1, 7}, {3, 4}, {5, 6}}}, Expected: 3, Hidden: true, Note: "unsorted: [6,9], [1,7] and [5,6] all contain the point 6"},
			{Input: map[string]interface{}{"intervals": [][]int{{1, 5}, {5, 9}, {5, 6}}}, Expected: 3, Hidden: true, Note: "three intervals meet at the point 5: ends must come after starts"},
			{Input: map[string]interface{}{"intervals": itdSliding(100000, 777)}, Expected: 778, Hidden: true, Timeout: 5000, Note: "100000 intervals [i, i + 777] in shuffled order, the largest input: at most 778 share a point. Counting at every start is 10^10 checks and runs out of time; sorting the 2n events is O(n log n)"},
		},
		TimeComplexity:  "O(n log n)",
		SpaceComplexity: "O(n)",
		StarterCode:     "def maxOverlap(intervals):\n    # Return the most closed intervals that share one point\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "If you walked along the number line from left to right, what would change at the moment you reach an interval's start, and what at its end? What is the answer in terms of that changing number?"},
			{Level: 2, Type: "insight", Content: "Only the endpoints change how many intervals are open, so record two events per interval: +1 at the start, -1 at the end. Sort the events and keep a running total; the answer is its maximum. At equal times, put starts before ends for closed intervals, so a touching pair is counted together (sweep line, Chapter 18; it is the idea behind Meeting Rooms II).", ChapterRef: 18},
			{Level: 3, Type: "plan", Content: "1. Build events: (start, 0) for a start and (end, 1) for an end, so that starts sort before ends at the same time.\n2. Sort the events.\n3. Walk through them with a running count of open intervals and a best value.\n4. A start adds 1 and updates best; an end subtracts 1.\n5. Return best."},
			{Level: 4, Type: "skeleton", Content: "def maxOverlap(intervals):\n    events = []\n    for start, end in intervals:\n        events.append((start, ____))\n        events.append((end, ____))\n    events.sort()\n    current = best = 0\n    for time, kind in events:\n        if kind == 0:\n            current += 1\n            best = max(best, current)\n        else:\n            current ____ 1\n    return best"},
		},
		Solution: Solution{
			Code:            "def maxOverlap(intervals):\n    events = []\n    for start, end in intervals:\n        events.append((start, 0))\n        events.append((end, 1))\n    events.sort()\n    current = best = 0\n    for time, kind in events:\n        if kind == 0:\n            current += 1\n            best = max(best, current)\n        else:\n            current -= 1\n    return best",
			Explanation:     "A sweep line turns intervals into events so that one sorted pass answers 'how many are open?'. Kind 0 marks a start and kind 1 an end, so a tuple sort puts starts before ends at the same time, which is what closed intervals need. It builds on Total Covered Length (sort by endpoints, one running state) but tracks a count instead of a block. Meeting Rooms II in the ladder is this sweep for half-open meetings, where an end at time t frees the room for a start at t, so the kinds swap.",
			BruteForce:      "For each interval start, count how many intervals contain that point: O(n^2). The maximum overlap always happens at some interval's start, so checking only starts is enough, but every check rescans the whole list.",
			KeyInsight:      "The number of open intervals changes only at endpoints, so it is enough to process the 2n endpoints in time order, never the points in between. The answer is the peak of the running count, and the tie rule decides whether touching intervals count.",
			WhyItWorks:      "Invariant: after processing all events before the current one in sorted order, `current` equals the number of intervals that have started but not yet ended, all of which contain the next event's time as long as it is not an end processed earlier. A start can only increase the count, so the maximum occurs right after a start; recording best there is enough. At equal times starts are processed first, so when an interval starts at t every interval ending at t has not been closed yet; with closed intervals they do share the point t, which is the count we want. Using ends first would drop them just before the start and under-count touching pairs. Each event is processed once, so the total is O(n log n) for the sort plus O(n).",
			CommonMistakes:  []string{"Putting ends before starts at the same time (for example sorting tuples `(time, -1)` and `(time, +1)`, where -1 sorts first). Closed intervals that touch, such as [1,3] and [3,5], then never count as overlapping. That is correct for half-open meetings (Meeting Rooms II) but wrong here.", "Adding +1 for starts but never subtracting at ends, so the answer is just the number of intervals.", "Sorting the starts and ends separately and then forgetting to merge them in time order, or comparing positions instead of times.", "Updating best after an end instead of after a start. The count only rises at a start, so the maximum is missed, or the empty list is handled with a stale value."},
			TimeComplexity:  "O(n log n): sorting the 2n events",
			SpaceComplexity: "O(n): the events list",
			Walkthrough: []WalkthroughStep{
				{Title: "Turn intervals into events", Explanation: "Each interval becomes a start event and an end event. The second field is the tie-break: 0 for a start, 1 for an end, so starts sort first at equal times.", CodeSnippet: "events.append((start, 0))\nevents.append((end, 1))", LineStart: 4, LineEnd: 5},
				{Title: "Sort the events", Explanation: "Sorting orders by time, then starts before ends.", CodeSnippet: "events.sort()", LineStart: 6, LineEnd: 6},
				{Title: "Count the open intervals", Explanation: "A start opens one more interval, so add 1 and see whether this is a new peak.", CodeSnippet: "current += 1\nbest = max(best, current)", LineStart: 10, LineEnd: 11},
				{Title: "Close an interval", Explanation: "An end subtracts one. The peak never rises here, so nothing else is needed.", CodeSnippet: "current -= 1", LineStart: 13, LineEnd: 13},
			},
			Alternatives: []AltSolution{
				{Name: "Count at every start", TooSlow: true, Code: "def maxOverlap(intervals):\n    best = 0\n    for point, _ in intervals:\n        count = sum(1 for start, end in intervals if start <= point <= end)\n        best = max(best, count)\n    return best", TimeComplexity: "O(n^2)", SpaceComplexity: "O(1)", Explanation: "The maximum overlap is reached at some interval's start, so test just those points against every interval. It is right but rescans the list for every start."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why do starts come before ends at the same time for closed intervals?", Answer: "An interval that starts at t and one that ends at t both contain t, so at that instant they are open together. Processing the start first lets the count include both before the end subtracts."},
			{Prompt: "What changes for half-open intervals [start, end)?", Answer: "An interval ending at t no longer contains t, so the end must be processed first: use kind 0 for ends and 1 for starts. That is Meeting Rooms II."},
		},
	},
	{
		ID:              "drill-min-arrows-balloons",
		Number:          452,
		Kind:            KindDrill,
		Order:           6,
		Title:           "Minimum Arrows to Burst Balloons",
		Slug:            "minimum-number-of-arrows-to-burst-balloons",
		Difficulty:      "Medium",
		Category:        "intervals",
		Tags:            []string{"Intervals", "Greedy", "Sorting", "Foundations"},
		RelatedChapters: []int{18},
		Description:     "Balloons are pinned to a wall, and `points[i] = [xstart, xend]` is the horizontal span of balloon `i`. A vertical arrow shot at position `x` bursts every balloon whose span contains `x`; the spans are **closed**, so `xstart <= x <= xend` counts and a balloon whose edge is exactly at `x` bursts too. Arrows keep flying, so one arrow can burst many balloons.\n\nReturn the smallest number of arrows that bursts every balloon. An empty list needs 0.\n\nSort by **end**. Shoot the first arrow at the end of the first balloon: that is as far right as it can go while still bursting it, so it catches the most balloons that follow. Every balloon that starts at or before the arrow is burst by it. The first one that starts beyond it needs a new arrow, again placed at its end.",
		Constraints:     []string{"0 <= points.length <= 100000", "points[i].length == 2", "-2147483648 <= xstart < xend <= 2147483647", "Spans are closed"},
		Examples: []Example{
			{Input: "points = [[10,16],[2,8],[1,6],[7,12]]", Output: "2", Explanation: "Shoot at 6 to burst [2,8] and [1,6], then at 12 to burst [10,16] and [7,12]."},
			{Input: "points = [[1,2],[2,3],[3,4],[4,5]]", Output: "2", Explanation: "One arrow at 2 bursts [1,2] and [2,3] (touching counts), another at 4 bursts [3,4] and [4,5]."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"points": [][]int{{10, 16}, {2, 8}, {1, 6}, {7, 12}}}, Expected: 2, Note: "example 1: two groups of overlapping balloons"},
			{Input: map[string]interface{}{"points": [][]int{{1, 2}, {2, 3}, {3, 4}, {4, 5}}}, Expected: 2, Note: "example 2: touching balloons share an arrow"},
			{Input: map[string]interface{}{"points": [][]int{{1, 2}, {3, 4}, {5, 6}, {7, 8}}}, Expected: 4, Hidden: true, Note: "disjoint balloons need one arrow each"},
			{Input: map[string]interface{}{"points": [][]int{}}, Expected: 0, Hidden: true, Note: "no balloons"},
			{Input: map[string]interface{}{"points": [][]int{{3, 9}}}, Expected: 1, Hidden: true, Note: "one balloon"},
			{Input: map[string]interface{}{"points": [][]int{{1, 10}, {2, 3}, {4, 5}}}, Expected: 2, Hidden: true, Note: "a long balloon contains two others that do not touch each other: sorting by start would answer 1"},
			{Input: map[string]interface{}{"points": [][]int{{1, 2}, {2, 3}}}, Expected: 1, Hidden: true, Note: "touching balloons: an arrow at the shared edge bursts both (start > arrow, not >=)"},
			{Input: map[string]interface{}{"points": [][]int{{1, 4}, {3, 5}, {5, 8}}}, Expected: 2, Hidden: true, Note: "[3,5] and [5,8] touch, but the arrow at 4 covers only the first two; merging overlapping spans would say 1"},
			{Input: map[string]interface{}{"points": [][]int{{-2147483648, 2147483647}}}, Expected: 1, Hidden: true, Note: "extreme coordinates"},
			{Input: map[string]interface{}{"points": [][]int{{-5, -3}, {-4, 0}, {1, 2}}}, Expected: 2, Hidden: true, Note: "negative coordinates"},
			{Input: map[string]interface{}{"points": [][]int{{9, 12}, {1, 10}, {4, 11}, {8, 12}, {3, 9}, {6, 9}, {6, 7}}}, Expected: 2, Hidden: true, Note: "many overlaps in a row, unsorted: arrows at 7 and 12"},
		},
		TimeComplexity:  "O(n log n)",
		SpaceComplexity: "O(1)",
		StarterCode:     "def findMinArrowShots(points):\n    # Return the fewest arrows that burst every balloon\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "If you put the first arrow somewhere, which balloons does it burst, and where along the wall would you place it to catch as many of the ones that follow as possible?"},
			{Level: 2, Type: "insight", Content: "Look at the balloon that ends first. Any arrow that bursts it sits at or before its end, and moving the arrow right up to that end loses nothing and catches the most of the balloons that start later. So sort by end, shoot at the first end, skip every balloon whose start is at or before it, and shoot again at the next balloon that starts after it (greedy on intervals, Chapter 17 and Chapter 18).", ChapterRef: 18},
			{Level: 3, Type: "plan", Content: "1. Sort the balloons by end.\n2. Remember the position of the last arrow, if any.\n3. For each balloon in order: if no arrow yet, or its start is beyond the last arrow, shoot a new arrow at its end and count it.\n4. Otherwise the last arrow already bursts it.\n5. Return the number of arrows."},
			{Level: 4, Type: "skeleton", Content: "def findMinArrowShots(points):\n    arrows = 0\n    arrow_x = None\n    for start, end in sorted(points, key=lambda p: ____):\n        if arrow_x is None or start ____ arrow_x:\n            arrows += 1\n            arrow_x = ____\n    return arrows"},
		},
		Solution: Solution{
			Code:            "def findMinArrowShots(points):\n    arrows = 0\n    arrow_x = None\n    for start, end in sorted(points, key=lambda p: p[1]):\n        if arrow_x is None or start > arrow_x:\n            arrows += 1\n            arrow_x = end\n    return arrows",
			Explanation:     "This is the first drill where the sort key is the end, the greedy that Non-overlapping Intervals uses in the ladder: finishing earliest leaves the most room. Here the 'keep' decision becomes 'shoot a new arrow', and the arrow is fixed at the end of the first balloon of each group. It builds on the overlap test (start <= arrow means the arrow is inside the span) and contrasts with Total Covered Length, which sorted by start to merge blocks.",
			BruteForce:      "Try arrow positions: for every subset of endpoints check whether it bursts all balloons, which is exponential. A natural middle step is to try shooting at every endpoint and choosing the one that bursts the most, repeatedly, which is O(n^2) and can still be wrong, since the most popular spot is not always part of an optimal set.",
			KeyInsight:      "The balloon with the smallest end must be burst by some arrow at or before that end, and shifting that arrow right to the end keeps it in every balloon it was in that still reaches the end, plus possibly more. So an arrow at the smallest end is never worse.",
			WhyItWorks:      "Exchange argument. Let b be the balloon with the smallest end e. Any solution has an arrow x inside b, so x <= e. Move that arrow to e: every balloon it burst has start <= x <= e and end >= e (e is the smallest end), so it still contains e. So the moved arrow bursts at least the same balloons, and the solution stays valid with the same size. Therefore some optimal solution shoots at e. That arrow bursts exactly the balloons with start <= e; remove them and repeat on the rest, whose smallest end is again the first remaining balloon in sorted order. The scan implements this: a balloon needs a new arrow exactly when its start is greater than the last arrow's position.",
			CommonMistakes:  []string{"Sorting by start and comparing with the first balloon's end. For [[1,10],[2,3],[4,5]] the arrow sits at 10 and the answer is 1, but [2,3] and [4,5] cannot share a point. Sort by end and shoot at the end.", "Using `start >= arrow_x` as the new-arrow test. The spans are closed, so a balloon starting exactly at the arrow is burst; use `start > arrow_x`.", "Counting merged groups of overlapping intervals (the Merge Intervals count). [1,4], [3,5], [5,8] merge into one group but need two arrows, since no point lies in all three.", "Moving the arrow when a later balloon in the group is also burst. Keep it fixed at the end of the balloon that started the group."},
			TimeComplexity:  "O(n log n): sorting dominates",
			SpaceComplexity: "O(1) extra beyond the sorted copy",
			Walkthrough: []WalkthroughStep{
				{Title: "Sort by end", Explanation: "The balloon that ends first decides where the next arrow goes.", CodeSnippet: "for start, end in sorted(points, key=lambda p: p[1]):", LineStart: 4, LineEnd: 4},
				{Title: "Check whether the last arrow bursts it", Explanation: "The balloon is burst when its start is at or before the arrow (and its end is at or after the arrow, which sorting by end guarantees). So a start beyond the arrow means it is missed.", CodeSnippet: "if arrow_x is None or start > arrow_x:", LineStart: 5, LineEnd: 5},
				{Title: "Shoot a new arrow at its end", Explanation: "The new arrow goes at this balloon's end, as far right as it can go while still bursting it.", CodeSnippet: "arrows += 1\narrow_x = end", LineStart: 6, LineEnd: 7},
				{Title: "Return the count", Explanation: "Balloons that the last arrow already bursts are skipped without changing anything.", CodeSnippet: "return arrows", LineStart: 8, LineEnd: 8},
			},
			Alternatives: []AltSolution{
				{Name: "Sort by start and shrink the right edge", Code: "def findMinArrowShots(points):\n    arrows = 0\n    right = None\n    for start, end in sorted(points):\n        if right is None or start > right:\n            arrows += 1\n            right = end\n        else:\n            right = min(right, end)\n    return arrows", TimeComplexity: "O(n log n)", SpaceComplexity: "O(1)", Explanation: "Process by start, and keep the common region of the current group: when a balloon overlaps it, shrink its right edge to the smaller end. A new group starts when a balloon begins beyond the common region. Same answer, but the sort-by-end version needs no min."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why is it safe to put the arrow at the end of the first balloon, not somewhere inside?", Answer: "Any balloon that contains an earlier point of that balloon and that is still to be burst also reaches the balloon's end, because that is the smallest end among the remaining balloons. Moving the arrow to the end therefore never loses a balloon."},
			{Prompt: "How does this differ from Non-overlapping Intervals?", Answer: "Both sort by end and keep the earliest finisher. Non-overlapping Intervals counts the balloons that must be removed so that none overlap (it keeps a balloon when it starts at or after the last kept end), while here you count groups: each arrow stands for one group of mutually overlapping balloons."},
		},
	},
}

func init() {
	EmbeddedProblems = append(EmbeddedProblems, IntervalsDrills...)
}

// itdStepped is n intervals [10i + lo, 10i + hi]. With (0, 5) and (3, 8)
// each pair i meets only its own partner, in [10i + 3, 10i + 5].
func itdStepped(n, lo, hi int) [][]int {
	intervals := make([][]int, n)
	for i := range intervals {
		intervals[i] = []int{10*i + lo, 10*i + hi}
	}
	return intervals
}

// itdNested is k groups of four, shuffled: [5j, 5j+4] stays, [5j+1, 5j+3]
// and [5j+2, 5j+3] sit inside it, and [5j+3, 5j+5] pokes out past it and
// starts before the next group, so it stays too: 2k remain.
func itdNested(k int) [][]int {
	intervals := make([][]int, 0, 4*k)
	for j := 0; j < k; j++ {
		b := 5 * j
		intervals = append(intervals, []int{b, b + 4}, []int{b + 1, b + 3}, []int{b + 2, b + 3}, []int{b + 3, b + 5})
	}
	rand.New(rand.NewSource(4)).Shuffle(len(intervals), func(a, b int) {
		intervals[a], intervals[b] = intervals[b], intervals[a]
	})
	return intervals
}

// itdSliding is the closed intervals [i, i+k] for i in 0..n-1, shuffled: a
// point p is inside those with p-k <= i <= p, so at most k+1 at once.
func itdSliding(n, k int) [][]int {
	intervals := make([][]int, n)
	for idx, i := range rand.New(rand.NewSource(5)).Perm(n) {
		intervals[idx] = []int{i, i + k}
	}
	return intervals
}
