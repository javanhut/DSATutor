package chapter

// chapter21 is "Scale and Hard Problems", interview material for Google-style
// questions: recognising NP-complete problems in disguise (TSP, knapsack,
// colouring, set cover) and answering with the right exact or approximate
// tool, and handling data that does not fit in memory (external merge sort,
// streaming top-k, reservoir sampling, count-min sketch, hash partitioning,
// MapReduce). It also keeps k-nearest neighbours and ends with what to study
// next.
// Storyboards to include (IDs registered in app.js): none.
func chapter21() Chapter {
	return Chapter{
		Number:        21,
		Slug:          "beyond",
		Title:         "Scale and Hard Problems: NP-Completeness, Big Data, KNN and MapReduce",
		Category:      "",
		Prerequisites: []int{11, 16},
		Summary:       "Two things Google interviewers probe once the basic patterns are solid. First, hard problems in disguise: what P, NP, NP-complete and NP-hard mean in plain words, the famous NP-complete problems (travelling salesman, knapsack, subset sum, graph colouring, set cover and more), and how to recognise one, say so, and then use the constraints (bitmask DP for small n, pseudo-polynomial DP for small numbers, honest approximations otherwise). Second, data too big to fit: external merge sort, streaming top-k with a heap, reservoir sampling, count-min sketch, hash partitioning and MapReduce, plus k-nearest neighbours as a worked use of a heap. It ends with a map of what to study next.",
		Motivation: `A fruit stand has 1,000 labelled examples of apples and oranges, each described by weight (grams) and diameter (cm). A new fruit weighs 150 g and is 7 cm across. Writing rules by hand ("if weight > 140 and diameter < 7.5 ...") gets messy fast and breaks as soon as a new variety arrives. A simpler idea: find the few known fruits that look most like the new one and let them vote. That is k-nearest neighbours, and it needs nothing more than a distance formula, a way to pick the k smallest of 1,000 distances (a heap, Chapter 11) and a counter for the vote (Chapter 2).

Now scale up: count how often each word appears in 10 billion web pages. One machine reading 100 MB per second needs about a month just to read 250 TB. Split the pages across 1,000 machines and each needs well under an hour, but then every machine holds partial counts for the same words. MapReduce is the recipe for that: each machine maps its pages to (word, 1) pairs, the system shuffles pairs so that all pairs for one word meet on one machine (a distributed hash map), and each machine reduces its words by adding up the 1s.

Both ideas are fair game at Google. Interviewers ask for the best selection or route among exponentially many, sometimes in disguise, and they ask what you would do when the data does not fit in memory, on one disk or on one machine. This chapter gives you the vocabulary and the toolbox: recognise the hard problem, say its name, and reach for the exact-for-small-n, pseudo-polynomial or approximate tool the constraints allow; and for huge data, distil it to a few values with a heap, a sample, a sketch or MapReduce. Every tool is a composition of the data structures from this course.`,
		Objectives: []string{
			"Compute Euclidean and Manhattan distances between feature vectors and explain why features must be scaled first",
			"Trace a k-nearest-neighbours classification on a small data set, including the choice of k and the vote",
			"Implement KNN with heapq.nsmallest and state its cost per query in Big O",
			"Trace a MapReduce word count through the map, shuffle and reduce stages and explain what each stage can run in parallel",
			"Explain in plain words what P, NP, NP-complete and NP-hard mean, and why a fast exact algorithm for one NP-complete problem would give one for all",
			"Recognise TSP, knapsack, subset sum, graph colouring and set cover when they are disguised as scheduling, delivery or coverage stories, and choose bitmask DP, pseudo-polynomial DP or an honest approximation from the constraints",
			"Choose a tool for data that does not fit in memory (external merge sort, size-k heap, reservoir sampling, count-min sketch, hash partitioning, MapReduce) and tie it to the chapter that teaches its core pattern",
			"Choose a next topic to study and connect it to a pattern from an earlier chapter",
		},
		WhenToUse: []string{
			"KNN: you have labelled examples and want to label a new one by similarity, with little data and no time to train a model",
			"The statement asks for the best selection, route, colouring or cover among exponentially many options (NP-hard in disguise) and gives a tiny n or small integer weights",
			"The data is too large for memory or one machine: sort it, find the top k, sample it, count frequent items or aggregate it in one pass or in partitions",
			"KNN: 'find the k closest points / most similar items' to a query, which is a top-k selection with a heap",
			"MapReduce: the data is too large for one machine, and the answer is an aggregate per key (counts, sums, maximums, lists)",
			"MapReduce: the work splits into independent pieces whose partial results can be combined by key",
		},
		Concepts: []Concept{
			{
				Name:        "NP-complete problems in disguise",
				Description: "Some problems have no known fast exact algorithm, and a Google interviewer may hide one inside a story. Know the names (travelling salesman, knapsack, subset sum, graph colouring, vertex cover, independent set, clique, SAT, Hamiltonian path, bin packing, set cover), recognise them from the story, say so out loud, and then pick the tool the constraints allow.",
				WhyItWorks:  `P is the set of problems a computer can solve in polynomial time (n, n log n, n^2, ...). NP is the set of problems whose answer can be checked in polynomial time once someone hands you a candidate: given a proposed route you can add up its length in O(n), even if finding the shortest route seems to need trying astronomically many. NP-hard means at least as hard as everything in NP, and NP-complete means both: it is in NP and every NP problem can be turned into it by a reduction (a fast translation of one problem's inputs into the other's). So a fast exact algorithm for any one NP-complete problem would give a fast algorithm for all of them, and nobody has found one in over fifty years; whether P equals NP is unsolved, and almost everyone bets it does not. For you this means: if a problem is NP-complete, an interviewer who asks for a polynomial exact solution for large inputs is either mistaken or testing whether you can notice. The honest answers are exact in exponential time with small n, exact in pseudo-polynomial time when the numbers are small, or approximate and labelled as such.`,
				Intuition:   `A Sudoku is hard to solve but trivial to check: glance at a filled grid and verify every row, column and box in seconds. That gap between checking and finding is the heart of NP. Reductions are like saying 'if you can solve my route puzzle, you can solve my timetable puzzle, because I can rewrite a timetable as a route'. NP-complete problems are the ones everyone else can be rewritten into, so they are all equally hard together.`,
				CoreIdeas: []string{
					"P: solvable in polynomial time. NP: a proposed answer can be checked in polynomial time. NP-complete: in NP, and every NP problem reduces to it. NP-hard: at least as hard as NP-complete, and may not even be checkable (the optimisation version of TSP)",
					"Famous classes and their disguises: TSP (a route that visits every stop once), knapsack and subset sum (pick items under a weight limit, or hit an exact total), graph colouring (schedule so conflicting things get different slots), vertex cover and set cover (fewest guards or stations that cover everything), independent set and clique (a largest group with no pair, or every pair, in conflict), SAT (satisfy a set of either-or rules), Hamiltonian path (visit every node exactly once), bin packing (fit items into the fewest boxes)",
					"The interview move has three steps: recognise it ('this is the travelling salesman problem in disguise'), say it ('it is NP-hard, so I will not look for a polynomial exact algorithm'), then use the constraints",
					"n at most about 20: bitmask DP over subsets (TSP in O(2^n * n^2), Chapter 20 and 16) or backtracking with pruning (Chapter 12)",
					"Small integer weights or targets (capacity at most a few thousand): the pseudo-polynomial DP O(n * W) for knapsack and subset sum (Chapter 16). It is not polynomial in the input size, because W grows exponentially with its number of digits, so it is still consistent with NP-completeness",
					"Large n and no small numbers: a greedy or approximation algorithm, stated honestly as not exact (nearest neighbour for TSP, greedy colouring, greedy set cover which is within a ln n factor of optimal, first-fit decreasing for bin packing)",
					"Do not confuse the hard version with an easy cousin: shortest path, minimum spanning tree, bipartite matching, 2-colouring and 2-SAT are all in P; fractional knapsack is solved by greedy; the decision 'is there a route of length at most L' is NP-complete while 'is there an Eulerian circuit' is in P",
				},
				CommonMistakes: []string{
					"Writing a greedy for loading a truck or choosing stations and presenting it as optimal. Greedy by value per kilogram is exact for fractional knapsack but wrong for 0/1 knapsack; say 'this is an approximation' or use DP.",
					"Calling the O(n * W) knapsack DP polynomial and concluding P = NP. W is a number, not a count: with 60-bit weights the table is far too large. State it as pseudo-polynomial.",
					"Saying 'NP means not polynomial'. NP stands for nondeterministic polynomial: the problems whose answers are quick to check. Every problem in P is also in NP; the open question is the converse.",
					"Missing the disguise and trying to invent a clever polynomial algorithm for twenty minutes. If the statement asks for a best selection or ordering among exponentially many and the constraint is tiny (n <= 20), that tiny constraint is the hint.",
				},
				Examples: []CodeExample{
					{
						ID:       "tsp-bitmask",
						Title:    "Held-Karp: travelling salesman in O(2^n * n^2)",
						Language: "python",
						Snippet: `def shortest_tour(dist):
    n = len(dist)
    INF = float("inf")
    # best[mask][last]: cheapest path that starts at 0, visits exactly the
    # cities in mask, and ends at city last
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
                new_mask = mask | (1 << nxt)
                if cost < best[new_mask][nxt]:
                    best[new_mask][nxt] = cost
    full = (1 << n) - 1
    return min(best[full][last] + dist[last][0] for last in range(n))`,
						Notes: "Trying every ordering costs (n-1)! (about 87 billion for n = 15). Remembering only which cities were visited (the mask) and where we are (last) gives 2^n * n states, about 491,520 for n = 15. Still exponential, which is expected for an NP-hard problem.",
					},
					{
						ID:       "subset-sum-pseudo",
						Title:    "Subset sum as a pseudo-polynomial DP",
						Language: "python",
						Snippet: `def can_make(nums, target):
    reachable = {0}
    for x in nums:
        reachable |= {r + x for r in reachable if r + x <= target}
    return target in reachable`,
						Notes: "At most target + 1 sums are ever stored, so the work is O(n * target). With a target of 10^12 the same code is hopeless, which is why subset sum is still NP-complete.",
					},
				},
			},
			{
				Name:        "When the data doesn't fit",
				Description: "Google-scale questions ask what you do when the data is too big for memory, a disk or even one machine. The answers are a short toolbox: external merge sort, a size-k heap over a stream, reservoir sampling, a count-min sketch for heavy hitters, hashing to partition across machines, and MapReduce to distil a huge data set down to a few values. Each is an earlier chapter's pattern used under a memory budget.",
				WhyItWorks:  `The toolbox works because each tool needs memory proportional to the answer, not to the input. External merge sort: sort chunks that fit in memory, write them out as sorted runs, then merge the k runs while holding only one item per run in a min-heap (Chapter 11), so memory is O(k) however long the runs are. Streaming top-k: a min-heap of the k best items seen so far, where a new item replaces the smallest only if it is larger, costs O(n log k) time and O(k) memory in one pass. Reservoir sampling keeps k items so that after n items each has probability k/n of being in the sample: item number i (counting from 1) is kept with probability k/i, replacing a uniformly chosen slot, and a short induction shows every earlier item survives with the right probability. A count-min sketch is a small grid of counters with one hash function per row; an item's count is the minimum of its counters across rows, so collisions can only inflate it, never lower it, giving an over-estimate with a bounded error. Hashing the key modulo the number of machines sends equal keys to the same place, which is the shuffle of MapReduce and the group-by of Chapter 2.`,
				Intuition:   `A librarian must sort 10 million index cards in a room that holds 10,000. She sorts 10,000 at a time into piles (runs), then stands the 1,000 piles in a row and repeatedly takes the smallest top card of any pile (the k-way merge). For a live feed she keeps only a shortlist of the best 100 seen so far (the heap of size k). To pick a random card from a conveyor belt without knowing its length, she keeps one card and swaps it for the i-th card with probability 1/i (reservoir sampling).`,
				CoreIdeas: []string{
					"External merge sort: read as many items as fit, sort them, write a run; then merge all runs with a min-heap holding one item per run. Time O(n log n), memory O(chunk size) for the sort phase and O(k) for the merge (Chapter 11)",
					"Streaming top-k: a min-heap of size k, push each new item and pop the smallest when size exceeds k. O(n log k) time, O(k) memory, and it works on a stream you cannot rewind (Kth Largest Element in a Stream, Chapter 11)",
					"Reservoir sampling: keep the first k items; for item i > k, draw j uniformly from 0..i-1 and if j < k replace slot j. Every item ends up in the sample with probability k/n, using O(k) memory and one pass",
					"Count-min sketch: d rows of w counters and d hash functions; add(x) increments one counter per row; estimate(x) is the minimum over rows. It never undercounts, memory is O(d * w) however many distinct keys, and it finds heavy hitters (items above a frequency threshold) when combined with a small heap or candidate set",
					"Hashing to partition: machine = hash(key) % M sends every record of one key to one machine, so each machine can count its own keys exactly. A hot key can still overload one machine; split it by adding a salt and merge the partials after",
					"MapReduce distils a huge data set to per-key values: map to (key, value), shuffle by hash, reduce. Use a combiner for associative operations. Averages must travel as (sum, count) pairs (Chapter 2)",
					"Exact versus approximate: exact distinct counting or exact top-k of a skewed stream needs memory proportional to the number of distinct keys; sketches, Bloom filters and sampling trade a small, bounded error for memory that does not grow",
				},
				CommonMistakes: []string{
					"Answering 'load it all into a hash map' when the data does not fit. Ask how big the data and the memory are, then choose a streaming or partitioned approach before you code.",
					"Using a heap of all n items for the top k of a stream. Keep only k in a min-heap: the smallest of the current best k is the one to evict, so a min-heap, not a max-heap, is correct.",
					"Reservoir sampling with probability 1/n instead of k/i at step i, or drawing the replacement slot from 0..k-1 instead of 0..i-1. Both bias the sample toward later or earlier items.",
					"Reading a count-min sketch estimate as exact or as an under-estimate. It can only be too high, so use it to rule items out or to rank heavy hitters, not to report exact counts.",
					"Merging sorted runs by repeatedly concatenating and re-sorting. That is O(n log n) again per round; the heap merge streams each run once.",
				},
				Examples: []CodeExample{
					{
						ID:       "external-merge",
						Title:    "Merge sorted runs with a heap, and a streaming top-k",
						Language: "python",
						Snippet: `import heapq

def merge_runs(runs):
    heap = [(run[0], i, 0) for i, run in enumerate(runs) if run]
    heapq.heapify(heap)
    out = []
    while heap:
        value, i, pos = heapq.heappop(heap)
        out.append(value)
        if pos + 1 < len(runs[i]):
            heapq.heappush(heap, (runs[i][pos + 1], i, pos + 1))
    return out

def top_k_of_stream(stream, k):
    heap = []
    for x in stream:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)       # evict the smallest of the best k + 1
    return sorted(heap, reverse=True)`,
						Notes: "The heap in merge_runs never holds more than one entry per run. The heap in top_k_of_stream never holds more than k + 1 numbers, no matter how long the stream is.",
					},
					{
						ID:       "reservoir-countmin",
						Title:    "Reservoir sampling and a count-min sketch",
						Language: "python",
						Snippet: `import random

def reservoir_sample(stream, k):
    sample = []
    for i, x in enumerate(stream):         # i counts from 0
        if i < k:
            sample.append(x)
        else:
            j = random.randint(0, i)       # uniform over 0..i
            if j < k:
                sample[j] = x
    return sample

class CountMin:
    def __init__(self, width, seeds):
        self.width = width
        self.seeds = seeds
        self.rows = [[0] * width for _ in seeds]

    def _col(self, row, item):
        return (self.seeds[row] * item + row) % self.width

    def add(self, item):
        for r in range(len(self.rows)):
            self.rows[r][self._col(r, item)] += 1

    def estimate(self, item):
        return min(self.rows[r][self._col(r, item)] for r in range(len(self.rows)))`,
						Notes: "Item i + 1 is kept with probability k / (i + 1). Estimates are at least the true count; collisions only add.",
					},
				},
			},
			{
				Name:        "k-nearest neighbours (KNN)",
				Description: "To label a new point, measure its distance to every labelled example, keep the k closest, and let them vote (classification) or average their values (regression). There is no training phase: the data set itself is the model.",
				WhyItWorks:  `KNN rests on one assumption: points that are close in feature space tend to have the same label. If that holds, the labels of the nearest examples are good evidence for the query's label. Using k neighbours instead of 1 makes the vote robust: a single mislabelled or unusual example can decide a 1-NN prediction, but it is outvoted when k = 5. Making k too large has the opposite problem: with k = n every query gets the overall majority label. Picking the k closest of n distances is a top-k selection, so a heap of size k does it in O(n log k) instead of sorting all n distances in O(n log n). Each query must compute every distance, so the cost per query is O(n * d) for n examples with d features, which is why large systems use spatial indexes (k-d trees, approximate nearest-neighbour search).`,
				Intuition:   `Moving to a new neighbourhood and wondering which football team to support: you ask the five closest neighbours and go with the majority. Asking only the one next door risks a fan of a tiny club (k too small); asking the whole city just gives you the city's most popular team (k too big). Neighbours are training examples, closeness is distance in feature space, and the majority is the predicted label.`,
				CoreIdeas: []string{
					"Euclidean distance: sqrt(sum((a_i - b_i)^2)); compare squared distances to skip the square root, since it does not change the order",
					"Manhattan distance: sum(|a_i - b_i|), often better on grids or when features are counts",
					"Keep the k closest with heapq.nsmallest(k, distances): O(n log k) instead of O(n log n)",
					"Classification: majority vote of the k labels (use an odd k for two classes to avoid ties); regression: average of their values",
					"Cost per query is O(n * d) for n examples with d features; no training cost",
				},
				CommonMistakes: []string{
					"Choosing k = 1 and trusting it: one noisy example decides everything. Try several k values on held-out examples and pick the most accurate.",
					"Using an even k with two classes, which can tie 2-2. Use an odd k or break ties by the nearest neighbour's label.",
					"Sorting all distances for every query when only k are needed. Use a heap of size k (Chapter 11).",
				},
				Examples: []CodeExample{
					{
						ID:       "knn-classify",
						Title:    "KNN classification with a heap",
						Language: "python",
						Snippet: `import heapq
from collections import Counter

def knn_classify(points, labels, query, k):
    distances = []
    for point, label in zip(points, labels):
        d2 = sum((p - q) ** 2 for p, q in zip(point, query))
        distances.append((d2, label))
    nearest = heapq.nsmallest(k, distances)
    votes = Counter(label for _, label in nearest)
    return votes.most_common(1)[0][0]`,
						Notes: "Squared distances give the same order as real distances, so the square root is never needed.",
					},
				},
			},
			{
				Name:        "Feature scaling",
				Description: "Distances add up differences across features, so a feature measured in large units (dollars, grams) can drown out one measured in small units (years, centimetres). Rescale every feature to a comparable range before computing distances.",
				WhyItWorks:  `Euclidean distance squares and adds the per-feature differences. If income ranges over 20,000-200,000 and age over 18-90, a 1,000-dollar income difference contributes 1,000,000 to the squared distance while a 30-year age difference contributes only 900, so age is effectively ignored even if it matters more. Min-max scaling maps each feature to 0..1 with (x - min) / (max - min); standardisation maps it to mean 0 and standard deviation 1 with (x - mean) / std. After either, a one-unit difference means 'one full range' or 'one standard deviation' in every feature, so each feature gets a fair say. The scaling parameters must come from the training data and be applied unchanged to queries; otherwise the query lives in a different coordinate system.`,
				Intuition:   `Comparing two runners by 'distance' made of their marathon time in seconds and their age in decades: the seconds column is thousands of times larger, so the comparison is really just about time. Converting both columns to percent-of-range is like putting both on the same ruler before adding them up.`,
				CoreIdeas: []string{
					"Min-max: (x - min) / (max - min) maps the training range to 0..1",
					"Standardise: (x - mean) / std gives mean 0 and spread 1",
					"Compute min, max, mean and std on the training data only, then apply them to queries",
					"After scaling, choose the distance (Euclidean or Manhattan) and k",
				},
				CommonMistakes: []string{
					"Skipping scaling, so the feature with the largest numbers decides every neighbour. Scale first, then measure distance.",
					"Scaling the query with its own min and max (or rescaling the whole data set including the query), which shifts it into different coordinates. Reuse the training data's parameters.",
					"Dividing by zero when a feature is constant (max == min). Drop that feature or treat its scaled value as 0.",
				},
				Examples: []CodeExample{
					{
						ID:       "min-max-scale",
						Title:    "Min-max scaling per feature",
						Language: "python",
						Snippet: `def fit_min_max(points):
    columns = list(zip(*points))
    return [(min(col), max(col)) for col in columns]

def scale(point, ranges):
    return [(x - lo) / (hi - lo) if hi > lo else 0.0
            for x, (lo, hi) in zip(point, ranges)]

ranges = fit_min_max([[20000, 18], [200000, 90], [65000, 40]])
print(scale([110000, 54], ranges))   # [0.5, 0.5]`,
						Notes: "Fit the ranges once on the training data, then scale both the training points and every query with them.",
					},
				},
			},
			{
				Name:        "MapReduce: map, shuffle, reduce",
				Description: "A recipe for computing per-key aggregates over data spread across many machines: map each record to (key, value) pairs, shuffle so all pairs with the same key reach the same reducer, then reduce each key's list of values to one result.",
				WhyItWorks:  `Map runs on each chunk of input independently, so 1,000 machines can map 1,000 chunks at the same time with no communication. The shuffle is a distributed group-by: it sends each pair to the reducer chosen by hash(key) % number_of_reducers, so every value for a given key ends up in one place, which is the same job a dictionary of lists does on one machine (Chapter 2). Reduce then also runs in parallel, one key at a time, because keys are independent. The answer is correct as long as the reduce function only depends on the key's values and not on their order, which holds for sums, counts, maximums and minimums. When reduce is also associative (like +), each mapper can pre-reduce its own pairs (a 'combiner'), sending ('the', 5000) instead of five thousand ('the', 1) pairs across the network.`,
				Intuition:   `Counting votes in a national election. Each polling station counts its own ballots (map, in parallel), the per-candidate tallies are sent to one desk per candidate (shuffle, grouped by key), and each desk adds up its tallies (reduce, in parallel across candidates). Polling stations are mappers, candidates are keys, and the desks are reducers.`,
				CoreIdeas: []string{
					"Map: record -> list of (key, value) pairs, independent per record, so it parallelises perfectly",
					"Shuffle: group pairs by key, usually by sending each pair to reducer hash(key) % R",
					"Reduce: (key, list of values) -> result, independent per key",
					"A combiner pre-reduces on each mapper when reduce is associative and commutative (sums, counts, max)",
					"On one machine the same pipeline is a loop, a dictionary of lists and a final loop over the dictionary",
				},
				CommonMistakes: []string{
					"Writing a reduce that depends on the order of values (e.g. 'take the first value'). The shuffle gives no ordering guarantee; use order-independent operations or sort inside reduce.",
					"Using a combiner for an operation that is not associative, such as an average. Average of averages is wrong when groups differ in size; emit (sum, count) pairs and divide at the end.",
					"Choosing a key with very few distinct values (or one huge one), so one reducer gets almost all the data and the job waits for it. Pick keys that spread the work.",
				},
				Examples: []CodeExample{
					{
						ID:       "mapreduce",
						Title:    "Map, shuffle and reduce on one machine",
						Language: "python",
						Snippet: `from collections import defaultdict

def run_mapreduce(records, map_fn, reduce_fn):
    pairs = []
    for record in records:            # map: one record at a time
        pairs.extend(map_fn(record))
    groups = defaultdict(list)        # shuffle: group by key
    for key, value in pairs:
        groups[key].append(value)
    return {key: reduce_fn(key, values) for key, values in groups.items()}  # reduce`,
						Notes: "In a real cluster the map loop and the reduce loop run on many machines, and the dictionary becomes network traffic.",
					},
				},
			},
			{
				Name:        "Where to go next",
				Description: "The patterns from this course are the building blocks of more advanced topics. Pick the next topic by asking which pattern it extends, and learn it the same way: worked example first, then implement it yourself, then practise.",
				WhyItWorks:  `Advanced data structures are mostly the course's ideas with one more twist. Balanced BSTs (AVL, red-black trees) are Chapter 9's BSTs plus rotations that keep the height O(log n). Segment trees and Fenwick trees answer range-sum queries in O(log n) by combining divide and conquer (Chapter 8) with trees. k-d trees speed up the nearest-neighbour search of this chapter by splitting space like a BST splits numbers. Bloom filters combine hashing (Chapter 2) with a bit array (Chapter 20) to answer 'have I seen this?' in tiny memory, with occasional false positives. String algorithms such as KMP and rolling hashes extend sliding windows (Chapter 4). Because each one reuses a pattern you already know, learning it is a small step rather than a fresh start, and the evidence-based routine from Chapter 1 (worked examples, retrieval, spacing, interleaving) still applies.`,
				Intuition:   `The course is a set of familiar cities on a map. Each advanced topic is a road leading out of one of them: from Trees to balanced trees and segment trees, from Hash Maps and Bits to Bloom filters, from Sliding Window to string matching. Travel the road that starts at a city you know well.`,
				CoreIdeas: []string{
					"Trees -> balanced BSTs (AVL, red-black), segment trees, Fenwick trees, k-d trees",
					"Hashing + bits -> Bloom filters, consistent hashing, count-min sketch",
					"Sliding window and two pointers -> string matching (KMP, Rabin-Karp rolling hash)",
					"Graphs -> network flow and bipartite matching; DP -> bitmask DP and DP on trees",
					"Systems -> MapReduce, distributed key-value stores, approximate nearest-neighbour search",
				},
				CommonMistakes: []string{
					"Jumping to advanced topics while the basics are shaky. Keep the Review queue going so earlier patterns stay fresh; they are what the new topics are built on.",
					"Only reading about a new structure. Implement it from scratch once and trace it on a small input, the same way the chapters of this course did.",
				},
				Examples: []CodeExample{
					{
						ID:       "bloom-filter",
						Title:    "A tiny Bloom filter: hashing plus a bit array",
						Language: "python",
						Snippet: `class BloomFilter:
    def __init__(self, size=1024, hashes=3):
        self.size = size
        self.hashes = hashes
        self.bits = 0                    # one int used as a bit array (Chapter 20)

    def _positions(self, item):
        return [hash((i, item)) % self.size for i in range(self.hashes)]

    def add(self, item):
        for pos in self._positions(item):
            self.bits |= 1 << pos        # set bit pos

    def might_contain(self, item):
        return all((self.bits >> pos) & 1 for pos in self._positions(item))`,
						Notes: "might_contain never says False for an added item, but can say True for one never added (a false positive). That trade buys very small memory.",
					},
				},
			},
		},
		WorkedExamples: []WorkedExample{
			{
				Title:   "Spot the disguise: one truck, many parcels",
				Problem: "A courier has a truck that carries at most 10 kg. Parcels weigh [5, 4, 6, 3] kg and pay [10, 40, 30, 50] pounds. Choose the parcels that maximise the total pay without exceeding the limit. Say what famous problem this is, whether it is NP-complete, and give an exact answer for these inputs.",
				Steps: []WorkedStep{
					{
						Subgoal:     "Recognise the disguise",
						Explanation: "Items with a weight and a value, one limited container, and a request for the best selection: this is the 0/1 knapsack problem. Each parcel is taken whole or not at all, which is what makes it hard.",
						Code:        "# parcels = items, truck = knapsack, pay = value, kg = weight",
						State:       "problem: 0/1 knapsack (NP-hard in general)",
					},
					{
						Subgoal:     "Say it, and look for a trap",
						Explanation: "Saying 'knapsack is NP-complete, so I will not hunt for a polynomial algorithm in the number of bits' shows the interviewer you know the theory. A tempting greedy by pay per kilogram is not exact for whole parcels: ratios are 2, 10, 5, 16.7, so it takes 3 kg (50), then 4 kg (40), leaves 3 kg unused, total 90. That happens to equal the best here, but it fails on other inputs.",
						Code:        "# greedy by value/weight is an approximation for 0/1 knapsack",
						State:       "greedy = approximate; need DP for exact",
					},
					{
						Subgoal:     "Use the constraints",
						Explanation: "The capacity is small (10), so the pseudo-polynomial DP of Chapter 16 applies: best[room] is the best pay using at most room kilograms. Loop rooms downward so each parcel is used at most once.",
						Code: `best = [0] * (capacity + 1)
for w, v in zip(weights, values):
    for room in range(capacity, w - 1, -1):
        best[room] = max(best[room], best[room - w] + v)`,
						State: "O(n * capacity) = 4 * 10 steps",
					},
					{
						Subgoal:     "Read the exact answer and state the cost honestly",
						Explanation: "Taking the 3 kg and 4 kg parcels uses 7 kg for 90. Adding the 5 kg parcel would make 12 kg, too heavy; replacing the 4 kg with the 6 kg parcel gives 3 + 6 = 9 kg for 80. So 90 is the best. Remember to add that the DP is O(n * W), pseudo-polynomial: fine for W = 10, hopeless for W = 10^12, where only an approximation is realistic.",
						Code:        "return best[capacity]",
						State:       "best[10] = 90",
					},
				},
				Code: `def best_pay(weights, values, capacity):
    best = [0] * (capacity + 1)
    for w, v in zip(weights, values):
        for room in range(capacity, w - 1, -1):
            best[room] = max(best[room], best[room - w] + v)
    return best[capacity]`,
			},
			{
				Title:   "Classify a point with 3-nearest neighbours",
				Problem: "Training points (already on comparable scales): (1,1) A, (2,1) A, (4,4) B, (5,4) B, (4,5) B. Classify the query (2,2) with k = 3.",
				Steps: []WorkedStep{
					{
						Subgoal:     "Measure every distance",
						Explanation: "Compute the squared Euclidean distance from the query to each training point. Squaring keeps the same order as the true distance and avoids square roots.",
						Code: `distances = []
for point, label in zip(points, labels):
    d2 = sum((p - q) ** 2 for p, q in zip(point, query))
    distances.append((d2, label))`,
						State: "(1,1): 1+1=2 A; (2,1): 0+1=1 A; (4,4): 4+4=8 B; (5,4): 9+4=13 B; (4,5): 4+9=13 B",
					},
					{
						Subgoal:     "Keep the k closest",
						Explanation: "Only the 3 smallest distances matter. heapq.nsmallest keeps a heap of size k while scanning, which costs O(n log k) instead of sorting everything.",
						Code:        "nearest = heapq.nsmallest(k, distances)",
						State:       "nearest = [(1, A), (2, A), (8, B)]",
					},
					{
						Subgoal:     "Vote",
						Explanation: "Count the labels of the k neighbours. With k = 3 and two classes a tie is impossible.",
						Code:        "votes = Counter(label for _, label in nearest)",
						State:       "votes = {A: 2, B: 1}",
					},
					{
						Subgoal:     "Return the winning label",
						Explanation: "The majority label is the prediction. With k = 5 the vote would be A 2, B 3 and the answer would flip to B, which is why k is chosen by testing on held-out data.",
						Code:        "return votes.most_common(1)[0][0]",
						State:       "returns 'A'",
					},
				},
				Code: `import heapq
from collections import Counter

def knn_classify(points, labels, query, k):
    distances = []
    for point, label in zip(points, labels):
        d2 = sum((p - q) ** 2 for p, q in zip(point, query))
        distances.append((d2, label))
    nearest = heapq.nsmallest(k, distances)
    votes = Counter(label for _, label in nearest)
    return votes.most_common(1)[0][0]`,
			},
			{
				Title:   "Count words with MapReduce",
				Problem: "Count how often each word appears in the lines [\"the cat\", \"the dog the end\"], structured as map, shuffle and reduce so that each stage could run on many machines.",
				Steps: []WorkedStep{
					{
						Subgoal:     "Map: emit pairs",
						Explanation: "Each line is turned into (word, 1) pairs on its own, without looking at any other line. That independence is what lets thousands of machines map at once.",
						Code: `def map_words(line):
    return [(word, 1) for word in line.split()]`,
						State: "\"the cat\" -> (the,1) (cat,1); \"the dog the end\" -> (the,1) (dog,1) (the,1) (end,1)",
					},
					{
						Subgoal:     "Shuffle: group by key",
						Explanation: "Bring all values for the same key together. On one machine this is a dictionary of lists; in a cluster each pair is sent to the reducer numbered hash(key) % R.",
						Code: `groups = defaultdict(list)
for key, value in pairs:
    groups[key].append(value)`,
						State: "the: [1, 1, 1]; cat: [1]; dog: [1]; end: [1]",
					},
					{
						Subgoal:     "Reduce: combine each group",
						Explanation: "Each key's values are combined independently of other keys. Adding is order-independent, so it does not matter in which order the shuffle delivered the 1s.",
						Code: `def reduce_count(key, values):
    return sum(values)`,
						State: "the -> 3; cat -> 1; dog -> 1; end -> 1",
					},
					{
						Subgoal:     "Collect the results",
						Explanation: "The output is one result per key. A combiner could have summed the two (the, 1) pairs from the second line on its mapper, sending (the, 2) instead.",
						Code:        "return {key: reduce_count(key, values) for key, values in groups.items()}",
						State:       "{'the': 3, 'cat': 1, 'dog': 1, 'end': 1}",
					},
				},
				Code: `from collections import defaultdict

def map_words(line):
    return [(word, 1) for word in line.split()]

def reduce_count(key, values):
    return sum(values)

def word_count(lines):
    pairs = []
    for line in lines:
        pairs.extend(map_words(line))
    groups = defaultdict(list)
    for key, value in pairs:
        groups[key].append(value)
    return {key: reduce_count(key, values) for key, values in groups.items()}`,
			},
		},
		Completions: []CompletionProblem{
			{
				Title:  "KNN regression: predict a price",
				Prompt: "Predict a house price as the average price of the k nearest houses. Reuse the subgoals Measure every distance and Keep the k closest, then replace the vote with an average.",
				Code: `import heapq

def knn_predict(points, prices, query, k):
    distances = []
    for point, price in zip(points, prices):
        d2 = sum((p - q) ** 2 for p, q in zip(point, query))
        distances.append((d2, price))
    nearest = heapq.nsmallest(____, distances)
    total = 0
    for _, price in nearest:
        total += ____
    return total / ____`,
				Blanks:      []string{"k", "price", "k"},
				Explanation: "Regression differs from classification only in the last step: instead of counting labels, average the neighbours' values. nsmallest(k, ...) keeps the k closest (distance, price) pairs, the loop adds their prices, and dividing by k gives the mean. With k = 2 and nearest pairs (1, 300) and (4, 320): total = 620, prediction 620 / 2 = 310.",
			},
			{
				Title:  "MapReduce: hottest temperature per city",
				Prompt: "Each record is a line \"city,temperature\". Fill in the map so the city is the key, and the reduce so each city's result is its maximum temperature.",
				Code: `def map_reading(line):
    city, temp = line.split(",")
    return [(____, int(temp))]

def reduce_max(city, temps):
    return ____`,
				Blanks:      []string{"city", "max(temps)"},
				Explanation: "The key decides what gets grouped together, so it must be the city. max is order-independent and associative, so it is a safe reduce and could also be used as a combiner on each mapper. For [\"oslo,3\", \"rome,21\", \"oslo,7\"] the result is {oslo: 7, rome: 21}.",
			},
		},
		CheckQuestions: []CheckQuestion{
			{
				Prompt: "An interviewer says: 'A delivery driver must visit 15 addresses exactly once and return home, using the least total distance. Give me the best algorithm.' What is the best response?",
				Choices: []string{
					"Try every ordering with recursion and call it done: it is exact, and 15! is small enough",
					"Say this is the travelling salesman problem, which is NP-hard; with n = 15 use bitmask DP over visited sets in O(2^n * n^2), and mention nearest neighbour as an approximation for large n",
					"Run Dijkstra from the depot, since it finds shortest paths",
					"Sort the addresses by distance from home and visit them in that order, which is optimal",
				},
				Answer:      1,
				Explanation: "Visiting every stop once and returning is TSP. 15! is about 1.3 trillion orderings, far too many, while 2^15 * 15^2 is about 7.4 million steps. Dijkstra gives shortest paths between points, not a tour through all of them, and sorting by distance from home is a heuristic that is not optimal.",
			},
			{
				Prompt: "A university must schedule exams so that no student has two exams at the same time, using as few time slots as possible. Which famous problem is this, and what is the honest approach for 5,000 exams?",
				Choices: []string{
					"Interval scheduling; sort by end time and take greedily, which is exact",
					"Graph colouring (exams are nodes, shared students are edges, slots are colours), NP-hard, so use a greedy colouring heuristic and say it is not guaranteed minimal",
					"Minimum spanning tree with Kruskal, which is exact in O(E log E)",
					"Topological sort, since some exams must come before others",
				},
				Answer:      1,
				Explanation: "Conflicts between exams form a graph and slots are colours, so the minimum number of slots is the chromatic number, which is NP-hard to compute. For thousands of exams, greedy colouring (order by number of conflicts, give each the lowest free slot) is the practical answer, with the honest note that it may use more slots than necessary. Interval scheduling needs fixed times, not conflicts between pairs of exams, and nothing here has a required ordering.",
			},
			{
				Prompt: "You must pick the fewest fire stations so that every town is within reach of at least one. Each station covers a known set of towns, and there are 200 candidate stations. Which statement is correct?",
				Choices: []string{
					"This is set cover, which is NP-hard; the greedy rule 'repeatedly pick the station that covers the most uncovered towns' is a standard approximation, not exact",
					"This is set cover, which is in P, so a greedy rule is exact",
					"This is the shortest path problem and BFS solves it exactly",
					"This is 2-colouring, which is solved by BFS",
				},
				Answer:      0,
				Explanation: "Choosing the fewest sets whose union covers everything is set cover, one of Karp's original 21 NP-complete problems. The greedy rule is guaranteed to be within about ln n times the optimum but is not always optimal. Greedy being exact would imply the usual intuition that most-coverage is always best, which small counterexamples disprove.",
			},
			{
				Prompt: "Which tool fits? 'Find the 100 most frequent search queries from a log of 50 billion lines that cannot be loaded into memory and arrives as a stream.'",
				Choices: []string{
					"Sort the whole log with the built-in sort and count runs",
					"Hash each query to one of M machines so that equal queries meet, count exactly with a hash map on each machine, keep a size-100 heap on each, then merge the M heaps",
					"Keep a max-heap of all 50 billion lines",
					"Use reservoir sampling and report the sample as the exact top 100",
				},
				Answer:      1,
				Explanation: "Partition by hash(query) % M so all copies of a query land on one machine (the shuffle of MapReduce). Each machine counts its own queries exactly, keeps a min-heap of its best 100, and the final answer is the best 100 of the M x 100 candidates. Sorting 50 billion lines does not fit, a heap of everything does not fit, and a sample gives approximate frequencies, not the exact top 100. A count-min sketch is the alternative when approximate counts suffice.",
			},
			{
				Prompt: "Chapter 16 review: a knapsack DP runs in O(n * W) where W is the capacity. Why does this not contradict knapsack being NP-complete?",
				Choices: []string{
					"It does contradict it; the DP proves P = NP",
					"W is a number whose size in bits is log W, so O(n * W) is exponential in the input length: it is pseudo-polynomial and only fast when W is small",
					"The DP is only approximate",
					"The DP only works for fractional items",
				},
				Answer:      1,
				Explanation: "The input encodes W in about log2(W) bits, so a W of 2^60 has just 60 bits but would need a table of 2^60 columns. Polynomial time means polynomial in the number of bits of the input. The DP is exact for 0/1 items; it is just slow when the numbers are huge, which is why the problem stays NP-complete.",
			},
			{
				Prompt:      "In your own words: what do P, NP, NP-complete and NP-hard mean, and what is the three-step interview move when you suspect a problem is NP-hard?",
				Explanation: "Model answer: P is the set of problems solvable in polynomial time. NP is the set whose proposed answers can be verified in polynomial time. NP-complete problems are the hardest in NP: every NP problem reduces to them, so a fast exact algorithm for one gives one for all, and none is known. NP-hard means at least as hard as those (it may not even be checkable, like finding the optimal tour). The interview move: recognise the disguise, say its name and that it is NP-hard so no polynomial exact algorithm is expected, then use the constraints: n <= 20 means bitmask DP or pruned backtracking, small integer weights mean a pseudo-polynomial DP, and otherwise a greedy or approximation that you describe honestly as not exact.",
			},
			{
				Prompt:      "Name the tool you would pick for each: (1) sort 1 TB of numbers with 8 GB of memory, (2) the 10 largest values in an endless stream, (3) a uniformly random sample of 100 log lines from a file of unknown length, (4) approximate counts of how often each of 10 million URLs occurs, (5) total sales per country over 10 billion records. Tie each to an earlier chapter.",
				Explanation: "Model answer: (1) external merge sort: sort 8 GB chunks into runs, then a k-way merge with a min-heap holding one item per run (Chapter 11). (2) a min-heap of size 10: push each number, pop the smallest when the size exceeds 10, O(n log k) and O(k) memory (Chapter 11). (3) reservoir sampling with k = 100: keep the first 100, then replace slot j with probability k/i (a one-pass scan with a counter, Chapter 2). (4) a count-min sketch: d hash rows of counters, estimate by the minimum, never an under-estimate (hashing, Chapter 2; bits and arrays, Chapter 20). (5) MapReduce: map each record to (country, amount), shuffle by hash(country), reduce by summing, with a combiner on each mapper (Chapter 2).",
			},
			{
				Prompt: "Which earlier pattern fits? \"Find the 5 stored points closest to a query among 1,000,000 points, once.\"",
				Choices: []string{
					"Sort all 1,000,000 distances and take the first 5: O(n log n)",
					"Keep a max-heap of size 5 while scanning the distances (Chapter 11): O(n log k)",
					"Binary search (Chapter 6) over the distances",
					"Two pointers from both ends of the list (Chapter 3)",
				},
				Answer:      1,
				Explanation: "Picking the k smallest of n values is the top-k pattern from Chapter 11: a heap of size k is updated once per point, O(n log k), roughly n * 2.3 steps here. Sorting works but does O(n log n) work, about n * 20. Binary search needs a sorted order that the distances do not have, and two pointers need a sorted sequence and a pair condition.",
			},
			{
				Prompt: "Features are income in dollars (20,000 to 200,000) and age in years (18 to 90), unscaled. Which feature mostly decides who the nearest neighbours are?",
				Choices: []string{
					"Age, because it is listed second",
					"Income, because its differences are thousands of times larger and dominate the squared distance",
					"Both equally, because Euclidean distance treats all features the same",
					"Neither: KNN ignores feature values",
				},
				Answer:      1,
				Explanation: "Euclidean distance adds squared differences, so a 1,000-dollar gap adds 1,000,000 while a 30-year gap adds only 900. Distance treats the numbers equally, not the features, which is exactly why each feature must be scaled to a comparable range first.",
			},
			{
				Prompt: "Trace the word-count MapReduce on [\"a b a\", \"b a\"]. What is the result?",
				Choices: []string{
					"{'a': 3, 'b': 2}",
					"{'a': 2, 'b': 1}",
					"{'a': 1, 'b': 1}",
					"{'a b a': 1, 'b a': 1}",
				},
				Answer:      0,
				Explanation: "Map emits (a,1) (b,1) (a,1) from the first line and (b,1) (a,1) from the second. The shuffle groups a: [1,1,1] and b: [1,1], and reduce sums each list: a = 3, b = 2. {'a': 2, 'b': 1} is the count for the first line only, which is what you would get if reducers saw only one mapper's output.",
			},
			{
				Prompt: "Chapter 1 review: a KNN classifier stores n training examples with d features each and answers one query by computing every distance. What is the cost of one query, and what happens when n doubles?",
				Choices: []string{
					"O(d): the query time does not depend on n",
					"O(n * d): computing each distance costs O(d), so doubling n doubles the time",
					"O(log n): like binary search, doubling n adds one step",
					"O(n^2 * d): every pair of training points is compared",
				},
				Answer:      1,
				Explanation: "Each of the n distances needs d subtractions and squares, so one query is O(n * d) (plus O(n log k) for the heap). The cost grows linearly with n: twice the data means twice the time per query. That is why large systems build indexes such as k-d trees or approximate nearest-neighbour structures.",
			},
			{
				Prompt:      "Why does MapReduce need the shuffle step, and which data structure from Chapter 2 does it imitate on a single machine?",
				Explanation: "After the map step, the pairs for one key (say every ('the', 1)) are scattered across all mappers, but reduce needs all values of a key in one place to combine them. The shuffle routes every pair with the same key to the same reducer, typically by hash(key) % R. On one machine this is a hash map from key to a list of values (a defaultdict(list)), the group-by pattern from Chapter 2.",
			},
			{
				Prompt:      "Name one topic you would study next, the earlier chapter whose pattern it extends, and how you would learn it using the routine from this course.",
				Explanation: "Model answer: segment trees, which extend divide and conquer (Chapter 8) and binary trees (Chapter 9) to answer range-sum or range-minimum queries in O(log n) with O(log n) updates. Learn it by studying one worked example (build a segment tree for [2, 1, 5, 3] and trace a query on a sub-range), implementing it from scratch, explaining why each node stores the combination of its children's ranges, then solving two or three practice problems spaced over a few days. Any topic works as long as you name the pattern it builds on.",
			},
		},
	}
}
