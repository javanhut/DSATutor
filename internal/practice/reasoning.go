package practice

// Reasoning cases train choosing an approach, not coding it. Each one retells
// a ladder problem as a new story, so the learner has to derive the approach
// from what the slow solution keeps asking instead of recognising the title.
// See "Reason it out" in docs/practice.md.

// Verdicts for a ReasoningOption.
const (
	VerdictBest  = "best"  // the one that fits
	VerdictWorks = "works" // correct within the limits, but does needless work
	VerdictFails = "fails" // wrong answers, too slow, or breaks a stated rule
)

// ReasoningTool is a data structure or technique described by the question it
// answers cheaply, which is how the learner is meant to choose it.
type ReasoningTool struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Answers string `json:"answers"`
	Cost    string `json:"cost"`
}

// ReasoningOption is one tool offered for a case, and why it does or doesn't fit.
type ReasoningOption struct {
	Tool    string `json:"tool"`
	Verdict string `json:"verdict"`
	Why     string `json:"why"`
}

// ReasoningTwist changes one fact. The learner predicts whether the approach
// still works unchanged, apart from edits that keep the same argument.
type ReasoningTwist struct {
	Change   string `json:"change"`
	Survives bool   `json:"survives"`
	Why      string `json:"why"`
	Instead  string `json:"instead"` // what to do now, or what would have broken it
}

// ReasoningCase is one problem to reason through.
type ReasoningCase struct {
	ProblemID string            `json:"problemId"` // the ladder problem in disguise
	Story     string            `json:"story"`
	Limits    []string          `json:"limits"`
	Example   string            `json:"example"`
	SlowWay   string            `json:"slowWay"`  // the brute force, its cost, and whether it fits
	Question  string            `json:"question"` // what the slow way keeps asking
	Options   []ReasoningOption `json:"options"`
	Twist     ReasoningTwist    `json:"twist"`
	Clue      string            `json:"clue"` // the fact in the story that pointed here
}

// ReasoningTools is the small set of facts worth memorising.
var ReasoningTools = []ReasoningTool{
	{"hash", "Hash map or set", "Have I seen exactly this? How many times, or where?", "O(1) on average per lookup, O(n) memory"},
	{"sorting", "Sorting, or a list kept sorted", "What comes just before or after this value?", "O(n log n) to sort; inserting into a sorted list shifts O(n) items"},
	{"two-pointers", "Two pointers from both ends", "Which end can I rule out for good?", "O(n) once sorted, O(1) memory"},
	{"window", "Sliding window", "What does the current unbroken stretch contain, as it grows and shrinks?", "O(n), if each end only moves forward"},
	{"stack", "Stack", "What is the most recent item still waiting?", "O(1) per push or pop"},
	{"heap", "Heap", "What is the smallest (or largest) right now, while items come and go?", "O(log n) per push or pop, O(1) to look"},
	{"binary-search", "Binary search", "Where do the answers flip from no to yes?", "O(log n) checks"},
	{"prefix", "Running totals from each side", "What do all the items before (or after) this one combine to?", "O(n) once, then O(1) per question"},
	{"bfs", "Breadth-first search", "What can I reach in the fewest equal-cost steps?", "O(nodes + links)"},
	{"dfs", "Depth-first search", "What can I reach at all, following one path to its end?", "O(nodes + links)"},
	{"dijkstra", "Dijkstra (search with a heap)", "What is the cheapest place to reach next, when steps cost different amounts?", "O(links × log nodes), no negative costs"},
	{"union-find", "Union-find", "Are these two in the same group, as groups merge?", "Almost O(1) per merge or question"},
	{"dp", "Dynamic programming", "Did I already solve this smaller version?", "Number of smaller versions × work for each"},
	{"greedy", "Greedy choice", "Is one local choice always safe?", "Usually O(n) or O(n log n), but needs a proof"},
	{"backtracking", "Backtracking", "What are all the ways to do this?", "Usually exponential"},
}

// ReasoningCases mixes topics on purpose: neighbours need different tools.
var ReasoningCases = []ReasoningCase{
	{
		ProblemID: "longest-consecutive-sequence",
		Story:     "A museum has a shuffled box of ticket stubs, each with a serial number. Some numbers appear more than once. Find the length of the longest run of serial numbers with none missing. Where a stub sits in the box doesn't matter.",
		Limits:    []string{"Up to 100,000 stubs", "Serial numbers from -1,000,000,000 to 1,000,000,000", "Aim for O(n) time"},
		Example:   "Stubs 40, 7, 9, 8, 100, 7 give 3, for the run 7, 8, 9.",
		SlowWay:   "For each stub, look through the whole box for the next number, then the next, until one is missing. Each look costs O(n), and a box holding one long run needs O(n^2) looks, so O(n^3) in the worst case. That is hopeless for 100,000 stubs.",
		Question:  "\"Is this exact number somewhere in the box?\" It asks this again and again, and walks the whole box to answer each time.",
		Options: []ReasoningOption{
			{"hash", VerdictBest, "A set answers \"is this exact number here?\" in O(1). Then remove the second waste: only start counting at x when x - 1 is missing, so no run is counted from its middle. Each number is looked at a constant number of times, so the total is O(n)."},
			{"sorting", VerdictWorks, "Sorting puts each run side by side, so one pass finds the longest. That is correct in O(n log n), but it works out the order of every number when you only needed to know what is present."},
			{"window", VerdictFails, "A window looks at items next to each other in the box. Here a run is made of neighbouring values, which can be anywhere in the box."},
			{"stack", VerdictFails, "A stack gives you the most recent item. In a shuffled box, the most recent stub tells you nothing about which number comes next."},
		},
		Twist: ReasoningTwist{
			Change:   "The stubs are now handed to you one at a time, and after every stub you must report the longest run so far.",
			Survives: false,
			Why:      "The set still tells you what is present, but recounting every run after each stub costs O(n) each time: up to 100,000 × 100,000 steps. The repeated question has changed to \"how long are the runs that this new number touches?\"",
			Instead:  "Keep a hash map that stores each run's length at both of its ends. A new number x reads the run ending at x - 1 and the run starting at x + 1, joins them, and updates the two outer ends in O(1).",
		},
		Clue: "You need exact values, and the order of the items means nothing. That points to lookup by value.",
	},
	{
		ProblemID: "two-sum-ii",
		Story:     "A bank statement lists adjustments from lowest to highest; some are negative. Exactly one pair of different entries adds up to a disputed amount. Return the positions of that pair. The device doing this has almost no spare memory.",
		Limits:    []string{"Up to 30,000 entries, already sorted", "O(1) extra memory"},
		Example:   "Entries -3, 1, 4, 9 with a disputed amount of 5 give positions 2 and 3, because 1 + 4 = 5.",
		SlowWay:   "Try every pair: n(n - 1)/2, about 450 million pairs for 30,000 entries. That is O(n^2), and too slow in Python. It also never uses the fact that the list is sorted.",
		Question:  "\"Could this entry still be part of the answer?\" The slow way tries an entry against every partner, even when one comparison already rules all of them out.",
		Options: []ReasoningOption{
			{"two-pointers", VerdictBest, "Add the smallest and largest entries still in play. If the sum is too small, the smallest can't work with anyone, because it was just paired with the biggest partner available. Drop it. If the sum is too big, drop the largest for the same reason. Every step rules out one entry for good: O(n) time, O(1) memory."},
			{"hash", VerdictFails, "It would find the partner quickly, but storing the entries takes O(n) memory, which the device doesn't have. It also ignores the sorted order you were given for free."},
			{"binary-search", VerdictWorks, "For each entry, binary search for its partner. That is correct in O(n log n) with O(1) memory. But every search starts from scratch and forgets what the last one ruled out."},
			{"window", VerdictFails, "A window holds an unbroken stretch, but the two entries can be far apart with unrelated entries between them."},
		},
		Twist: ReasoningTwist{
			Change:   "The entries are no longer sorted, and you run the same approach on them as they are.",
			Survives: false,
			Why:      "\"Drop the smallest\" was only safe because the left end was the smallest. Take 1, 4, 3, 2 with a target of 7: 1 + 2 is too small, so drop 1. Then 4 + 2 is too small, so drop 4. But 4 + 3 was the answer.",
			Instead:  "If memory is now allowed, use a hash map from value to position: O(n). If it isn't, you could sort first, but you would need to keep the original positions somewhere.",
		},
		Clue: "The list is sorted and memory is tight. Sorted order means one comparison can rule out many pairs at once.",
	},
	{
		ProblemID: "longest-substring-without-repeating",
		Story:     "A radio station logs the ID of every song in the order it was played. Find the length of the longest unbroken stretch of the log in which no song was played twice.",
		Limits:    []string{"Up to 50,000 plays", "There may be thousands of different songs"},
		Example:   "The log A, B, C, B, D gives 3, for A, B, C (or C, B, D).",
		SlowWay:   "From every starting play, extend to the right until a song repeats, using a fresh set each time. With many different songs that is O(n^2), over a billion steps for 50,000 plays.",
		Question:  "\"Is the next song already in my current stretch?\" After each repeat, the slow way throws the stretch away and re-reads songs it had already checked.",
		Options: []ReasoningOption{
			{"window", VerdictBest, "Keep the stretch and a set of its songs. When the next song is already inside, drop songs from the left until it isn't. You never move the left end back, because a stretch with a repeat still has that repeat however far you extend it. Each play enters once and leaves at most once: O(n)."},
			{"two-pointers", VerdictFails, "Closing in from both ends needs a reason to rule out an end for good. If the whole log has a repeat, nothing tells you which end to drop."},
			{"sorting", VerdictFails, "Sorting would put equal songs together, but it destroys the play order, and the question is about an unbroken stretch in that order."},
			{"prefix", VerdictFails, "Running totals combine by subtracting. The number of different songs doesn't: songs seen up to play 9 minus songs seen up to play 4 isn't the number of different songs in between."},
		},
		Twist: ReasoningTwist{
			Change:   "Find the longest unbroken stretch in which every song that appears was played at least twice.",
			Survives: false,
			Why:      "The window relied on \"once a stretch is bad, extending it can't fix it\". That is now false. A, B is bad, but extending it to A, B, A, B makes it good. So a bad stretch no longer tells you when to move the left end.",
			Instead:  "Find a song played only once in the part you're looking at. No valid stretch can contain it, so split the log there and solve each side separately.",
		},
		Clue: "The answer is an unbroken stretch, and a broken rule stays broken as the stretch grows. The second half matters as much as the first.",
	},
	{
		ProblemID: "daily-temperatures",
		Story:     "You have a hotel's room price for each night. For every night, work out how many nights later the price is first strictly higher, or 0 if it never is.",
		Limits:    []string{"Up to 100,000 nights", "Prices from 30 to 100"},
		Example:   "Prices 50, 45, 48, 60 give 3, 1, 1, 0.",
		SlowWay:   "For each night, scan forward until a higher price turns up. If prices keep falling, every scan runs to the end: O(n^2), about 5 billion steps for 100,000 nights.",
		Question:  "\"Which earlier nights are still waiting for a higher price, and does tonight settle them?\" The slow way re-reads the same later prices for each waiting night.",
		Options: []ReasoningOption{
			{"stack", VerdictBest, "Nights still waiting have prices that never rise from oldest to newest; otherwise the later one would have settled the earlier one. So the most recent waiting night is always the cheapest and is settled first. Pop while tonight is higher, then push tonight. Each night is pushed once and popped at most once: O(n)."},
			{"heap", VerdictWorks, "Keep waiting nights in a min-heap and pop every one cheaper than tonight. That is correct in O(n log n). But the waiting nights are already in price order, so the heap does work you get for free."},
			{"window", VerdictFails, "A window drops its oldest item first. Here the oldest waiting night is often the most expensive, so it may be the last one settled."},
			{"binary-search", VerdictFails, "Binary search needs the later prices to be in order so that you can discard half. They go up and down."},
		},
		Twist: ReasoningTwist{
			Change:   "For each night, find the first later night that is at least 5 more expensive.",
			Survives: false,
			Why:      "The waiting nights are no longer in price order. With prices 70, 72, 75, the 72 doesn't settle the 70, so both wait with 72 on top. The 75 can't settle the 72, so the stack stops there and misses the 70 underneath.",
			Instead:  "Now the order has to be maintained, so the heap earns its cost: keep waiting nights in a min-heap by price, and pop while the cheapest is at most tonight minus 5. That is O(n log n).",
		},
		Clue: "\"The next later item that beats this one\" leaves a line of unresolved items, and the newest is always resolved first.",
	},
	{
		ProblemID: "koko-eating-bananas",
		Story:     "A print shop has a queue of jobs, each with a number of pages. You set one speed for the whole night: k pages per minute. Every job starts on a fresh minute, so a job of p pages takes p / k minutes, rounded up. Find the lowest whole-number speed that finishes every job within h minutes.",
		Limits:    []string{"Up to 10,000 jobs", "Up to 1,000,000,000 pages per job", "h is at least the number of jobs"},
		Example:   "Jobs of 3, 6 and 7 pages with h = 6 need speed 3: 1 + 2 + 3 = 6 minutes. Speed 2 would need 2 + 3 + 4 = 9.",
		SlowWay:   "Try speed 1, then 2, then 3, adding up the minutes each time. Each try costs O(n), and there may be a billion speeds to try, so up to about 10^13 steps.",
		Question:  "\"Is this speed fast enough?\" The slow way asks it for every speed in turn, even though one answer settles many others.",
		Options: []ReasoningOption{
			{"binary-search", VerdictBest, "If speed k is fast enough, every higher speed is too. So the answers read no, no, no, yes, yes, yes, and you only need to find the flip. Test the middle speed and discard half: about 30 tests of O(n) each."},
			{"greedy", VerdictFails, "The tempting shortcut is total pages divided by h. It ignores rounding up. Jobs of 1 and 9 pages with h = 2 average 5 pages per minute, but at speed 5 they take 1 + 2 = 3 minutes."},
			{"heap", VerdictFails, "A heap would hand you the biggest job, but you can't speed up one job alone. A single speed applies to all of them."},
			{"dp", VerdictFails, "There is no smaller version to reuse. The best speed for the first nine jobs doesn't tell you the best speed for ten."},
		},
		Twist: ReasoningTwist{
			Change:   "The printer now needs one extra minute to cool down after every job. Assume h is still large enough for some speed to work.",
			Survives: true,
			Why:      "The approach never depended on the exact formula. It needed only one thing: a higher speed never takes longer. Adding the same fixed time to every speed keeps that true, so there is still a single flip from no to yes.",
			Instead:  "It would break if some speeds jammed the printer, because the answers could go yes, no, yes. Then the middle test would no longer tell you which half to discard.",
		},
		Clue: "You want the lowest value that is good enough, and checking one value is easy. Then ask whether being good enough lasts as the value grows.",
	},
	{
		ProblemID: "find-median-from-data-stream",
		Story:     "A server reports its response times one by one. At any moment you may be asked for the middle value of all the times so far. If the count is even, that is the average of the two middle values.",
		Limits:    []string{"Up to 50,000 calls, mixing new times and questions", "Nothing is ever removed"},
		Example:   "After 5, 1, 9 the middle is 5. After 5, 1, 9, 7 it is 6.",
		SlowWay:   "Sort everything each time you're asked. That is O(n log n) per question, and with tens of thousands of questions it adds up to billions of steps.",
		Question:  "\"What is the largest of the lower half, and the smallest of the upper half?\" Sorting works out the order of every value just to read one or two from the middle.",
		Options: []ReasoningOption{
			{"heap", VerdictBest, "Use two heaps: a max-heap for the lower half and a min-heap for the upper half. The middle is always at their tops. A new time goes into the correct half, then one item moves across if the sizes differ by more than one: O(log n) per time, O(1) per question."},
			{"sorting", VerdictWorks, "Keep one sorted list and insert each time where it belongs. Finding the place is fast, but inserting shifts up to n items. That is correct and copes with 50,000 values in Python, but it keeps a full order you never use."},
			{"hash", VerdictFails, "A hash map can count each value, but it has no idea of order, so it can't tell you which value is in the middle."},
			{"window", VerdictFails, "A window forgets old items. Here every time since the start still counts."},
		},
		Twist: ReasoningTwist{
			Change:   "Report the value that 90% of the times are at or below, instead of the middle one.",
			Survives: true,
			Why:      "The two heaps never needed equal halves. They needed a fixed split point, with everything below it in one heap and everything above it in the other. Keep the sizes at 9 to 1 instead of 1 to 1, and the answer is still at the top.",
			Instead:  "It would break if old times expired. A heap is only quick at its top, so removing an arbitrary old value needs extra bookkeeping.",
		},
		Clue: "Items keep arriving, and you only ever need the value at one fixed split point, not the full order.",
	},
	{
		ProblemID: "meeting-rooms-ii",
		Story:     "Each car booked into a car park has an arrival time and a leaving time. A space is free again at the exact moment its car leaves. Find the fewest spaces that fit every car.",
		Limits:    []string{"Up to 100,000 cars", "Times from 0 to 1,000,000"},
		Example:   "Cars 0 to 30, 5 to 10 and 15 to 20 need 2 spaces.",
		SlowWay:   "The busiest moment is always some car's arrival. So for each arrival, check every car to count who is parked then: O(n^2), or 10 billion checks for 100,000 cars.",
		Question:  "\"Has any parked car left yet?\" For that you only need the car that leaves soonest. If that one is still there, all of them are.",
		Options: []ReasoningOption{
			{"heap", VerdictBest, "Take cars in order of arrival and keep the leaving times of parked cars in a min-heap. If the soonest leaving time has passed, reuse that space; otherwise add one. That is O(n log n). Sorting all arrivals and all leavings and sweeping through them is equally good."},
			{"stack", VerdictFails, "A stack gives you the car that arrived last, which needn't leave first. With cars 0 to 5, 1 to 10 and 6 to 7, at time 6 the top car stays until 10, so you'd miss that the first car has gone."},
			{"union-find", VerdictFails, "Grouping cars that overlap overcounts. Cars 0 to 30, 5 to 10 and 15 to 20 form one group of three, but the last two are never there together, so 2 spaces are enough."},
			{"window", VerdictFails, "A window would drop the car that arrived first, but that car may stay the longest. Arrival order isn't leaving order."},
		},
		Twist: ReasoningTwist{
			Change:   "There is now only one space, and you want to accept as many cars as possible.",
			Survives: false,
			Why:      "The heap answered \"how many are here at once?\", and nothing in that count tells you which cars to turn away. Taking cars by arrival fails too: with 0 to 30, 5 to 10 and 15 to 20, the first car blocks the other two.",
			Instead:  "Take cars in order of leaving time and accept each one that fits. The car that leaves soonest is always safe to accept, because it leaves the most room for the rest. Here a greedy choice has a proof.",
		},
		Clue: "Things start and end over time, and you keep needing to know which one ends next.",
	},
	{
		ProblemID: "rotting-oranges",
		Story:     "An office floor is a grid. Each cell is an empty space, a person who has heard some news, or a person who hasn't. Every minute, everyone who knows it tells the people directly above, below, left and right of them. Find how many minutes pass until everyone knows, or -1 if someone never will.",
		Limits:    []string{"Up to 250 × 250 cells", "Several people may know the news at the start"},
		Example:   "In a single row \"knows, hasn't, hasn't\", it takes 2 minutes.",
		SlowWay:   "Each minute, scan the whole grid and spread the news. A winding path can take about 30,000 minutes, each scanning 62,500 cells: roughly 2 billion steps.",
		Question:  "\"Who heard it in the last minute?\" Only they can tell someone new, but the slow way re-checks everybody.",
		Options: []ReasoningOption{
			{"bfs", VerdictBest, "Put everyone who knows at the start into a queue together, then handle the queue one minute at a time. Each person is reached first by the fewest steps, which is exactly when they hear it. Each cell is handled once: O(cells)."},
			{"dfs", VerdictFails, "Depth-first search follows one path to its end, so it may reach someone by a long route before the short one and give them too late a time. It answers \"can they hear it?\", not \"when?\""},
			{"union-find", VerdictFails, "It can tell you whether a person is connected to someone who knows, which settles the -1 case. It keeps no record of distance, so it can't give the minutes."},
			{"dijkstra", VerdictWorks, "It gives the right times. But every step costs exactly one minute, so people already come out of a plain queue in the right order and the heap adds nothing."},
		},
		Twist: ReasoningTwist{
			Change:   "Each person now takes their own time, from 1 to 9 minutes, to take in the news before they know it and can pass it on.",
			Survives: false,
			Why:      "The queue worked because fewer steps always meant less time. Now a route through two quick people can beat a route through one slow person, so the first route to arrive in the queue may not be the fastest.",
			Instead:  "Always continue from whoever will know it soonest. That needs the smallest time so far, so replace the queue with a heap. That is Dijkstra.",
		},
		Clue: "Something spreads one equal step at a time, and you want to know when it arrives.",
	},
	{
		ProblemID: "network-delay-time",
		Story:     "A software update starts on one server and spreads over one-way links. Each link takes its own time to copy. A server that has the update sends it along all its links at once. Find when the last server gets it, or -1 if one never does.",
		Limits:    []string{"Up to 100 servers and 6,000 links", "Copy times from 0 to 100"},
		Example:   "Links A to B (1), B to C (2) and A to C (5), starting at A, give 3: C gets it through B.",
		SlowWay:   "For each server, try every route from the start and keep the fastest. The number of routes grows exponentially, so this fails even for 100 servers.",
		Question:  "\"Of the servers still waiting, which one gets it next?\" The slow way keeps re-timing the same early parts of its routes.",
		Options: []ReasoningOption{
			{"dijkstra", VerdictBest, "The server with the smallest known time is final: any other route to it would first pass through a server that is reached no earlier, and links never take negative time. Settle it, update its neighbours, and let a heap give you the next smallest."},
			{"bfs", VerdictFails, "It finds the fewest links, not the least time. In the example, the direct link A to C uses one link but takes 5, while the two-link route takes 3."},
			{"greedy", VerdictFails, "Following the quickest link out of wherever you are ignores the rest of the route. With A to B (1), B to C (10) and A to C (5), it reaches C at 11 instead of 5."},
			{"dfs", VerdictFails, "The first path it finds needn't be the fastest. Fixing that means trying every path, which is the slow way again."},
		},
		Twist: ReasoningTwist{
			Change:   "Now every server sends a report back to one control server, over the same one-way links. Find how long the slowest report takes.",
			Survives: true,
			Why:      "It looks like a separate search from every server. But a route from X to the control server is the same as a route from the control server to X with every link turned round. Reverse all the links and run the same search once.",
			Instead:  "It would break if a link could have a negative time. Then a server you had already settled could be improved later, so the smallest known time would no longer be final.",
		},
		Clue: "It spreads like the fewest-steps kind of problem, but the steps have different costs.",
	},
	{
		ProblemID: "number-of-islands-ii",
		Story:     "Square platforms are placed on a lake one at a time, on a grid. Platforms that share a side form one dock. After each platform, report how many separate docks there are. The same square may be named twice, which changes nothing.",
		Limits:    []string{"Up to 30,000 squares on the lake", "Up to 30,000 placements"},
		Example:   "Placing (0,0), then (0,2), then (0,1) gives 1, 2, 1: the third platform joins the first two.",
		SlowWay:   "After every platform, recount the docks by exploring the whole lake: 30,000 recounts of up to 30,000 squares, about 900 million steps.",
		Question:  "\"Are these two neighbours already in the same dock?\" One new platform can only affect the docks it touches, but the slow way rediscovers all of them.",
		Options: []ReasoningOption{
			{"union-find", VerdictBest, "Add one dock for the new platform. For each neighbour, ask whether it is already in the same dock. If not, merge them and take one off the count. Groups only ever merge, which is exactly what union-find is quick at."},
			{"bfs", VerdictFails, "Its counts are right, but it starts from nothing after each platform. That is the slow way, and 900 million steps is too many. For a single count at the end, it would be a fine choice."},
			{"hash", VerdictFails, "A set tells you which neighbouring squares hold platforms. It can't tell you whether two of those platforms already belong to the same dock by a long way round."},
			{"prefix", VerdictFails, "Running totals can count platforms, but the number of docks depends on how they touch, and that isn't a sum."},
		},
		Twist: ReasoningTwist{
			Change:   "Platforms are now taken away one at a time instead of placed.",
			Survives: false,
			Why:      "Union-find remembers that squares are together, but not which platforms hold them together. Taking one out may split a dock into pieces, and there is no quick way to undo a merge in the middle.",
			Instead:  "If you know the whole list of removals in advance, run it backwards. Start from the final lake and add the platforms back, so that groups merge again. Then reverse your answers.",
		},
		Clue: "Groups only ever join, and you're asked about them after every change.",
	},
	{
		ProblemID: "coin-change",
		Story:     "A post office sells stamps in a few fixed values, with an unlimited supply of each. Find the fewest stamps that add up to exactly the postage, or -1 if it can't be done.",
		Limits:    []string{"Up to 12 stamp values", "Postage up to 10,000"},
		Example:   "Stamps of 1, 3 and 4 with postage 6 give 2 stamps: 3 + 3.",
		SlowWay:   "Try every stamp first, then every stamp after that, and so on. The number of sequences grows exponentially with the postage.",
		Question:  "\"What is the fewest stamps for the postage that's left?\" Different first stamps lead to the same amount left, and the slow way solves it from scratch every time.",
		Options: []ReasoningOption{
			{"dp", VerdictBest, "How you reached an amount doesn't matter, only how much is left. So there are at most 10,001 different questions. Answer them from 0 upwards: best(a) = 1 + the smallest best(a - s) over the stamps s. That is 12 × 10,000 steps."},
			{"greedy", VerdictFails, "Taking the largest stamp that fits is only safe for some sets of values. For postage 6 it takes 4, 1, 1, which is three stamps, but 3 + 3 is two."},
			{"backtracking", VerdictFails, "It gives the right answer in the end, but it is the slow way: it visits every sequence and re-solves the same amounts exponentially many times."},
			{"bfs", VerdictWorks, "Treat each amount as a place and each stamp as one step, then find the fewest steps from 0 to the postage. With each amount visited once, that is correct and does about the same work. It's the same idea seen as a graph."},
		},
		Twist: ReasoningTwist{
			Change:   "Each stamp value now has its own printing fee. Find the lowest total fee, instead of the fewest stamps.",
			Survives: true,
			Why:      "What's left to solve still depends only on the amount left, so the same table works. Add the stamp's fee instead of 1: best(a) = the smallest fee(s) + best(a - s).",
			Instead:  "It would break if you could use each stamp only once. Then what's left also depends on which stamps remain. With one stamp of 2 and postage 4, the same table would wrongly say 2 stamps.",
		},
		Clue: "Different choices lead back to the same leftover problem, and the local best choice isn't always safe.",
	},
	{
		ProblemID: "product-of-array-except-self",
		Story:     "A signal passes through a chain of filters, and each one multiplies it by a whole number, which may be zero or negative. For every filter, find what the whole chain would multiply by if that one filter were removed. The chip can't divide.",
		Limits:    []string{"Up to 100,000 filters", "O(n) time, no division"},
		Example:   "Filters 2, 3, 4 give 12, 8, 6.",
		SlowWay:   "For each filter, multiply all the others together: O(n^2), or 10 billion multiplications for 100,000 filters.",
		Question:  "\"What does everything before this filter multiply to, and everything after it?\" Neighbouring filters share almost all of that work.",
		Options: []ReasoningOption{
			{"prefix", VerdictBest, "Removing one filter leaves a left part and a right part. One pass from the left gives every left product, and one pass from the right gives every right product. Multiply the two for each filter: O(n), and no division."},
			{"window", VerdictFails, "Sliding means undoing the item that leaves, and undoing a multiplication is a division. That's banned, and it can't undo a zero anyway."},
			{"hash", VerdictFails, "Nothing here asks whether an exact value was seen. You need to combine values by position."},
			{"heap", VerdictFails, "A heap finds extremes. The product of all the others doesn't depend on which filter is the largest."},
		},
		Twist: ReasoningTwist{
			Change:   "For every filter, find the largest number among all the other filters, instead of their product.",
			Survives: true,
			Why:      "The approach needed only that \"all the others\" splits into a left part and a right part, and that you can combine the two answers. The largest of two largests works just as well as a product of two products. Keep a running largest from each side.",
			Instead:  "It would break if the numbers kept changing between questions, because one change could affect every running result after it. A tree of partial results (a segment tree) handles that.",
		},
		Clue: "\"Everything except this one\" is really two pieces: everything before it and everything after it.",
	},
}
