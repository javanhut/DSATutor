package practice

import "sort"

// TriesDrills are the trie foundations: build the node structure, learn what
// the end-of-word flag buys, store counts on nodes, then list, delete and
// compare words, before the tries ladder (Implement Trie, Add and Search
// Words, Word Search II) applies them. They follow docs/pedagogy.md like any
// problem, minus the brute force (a drill is the plain algorithm itself).
var TriesDrills = []*Problem{
	{
		ID:              "drill-trie-build-nodes",
		Number:          0,
		Kind:            KindDrill,
		Order:           1,
		Title:           "Build a Trie and Count Its Nodes",
		Slug:            "drill-trie-build-nodes",
		Difficulty:      "Easy",
		Category:        "tries",
		Tags:            []string{"Trie", "Design", "Hash Table", "Foundations"},
		RelatedChapters: []int{10, 9, 2},
		Description:     "A **trie** (say \"try\") stores words as a tree of letters. Every node except the root stands for one letter, and a word is the path of letters from the root down. Words that start the same way **share** the same first nodes, and that sharing is the whole point: it is why a trie can answer prefix questions quickly.\n\nThis drill makes you build the nodes yourself. Write a class `Trie` with:\n\n- `insert(word)`: add `word` to the trie, creating a new node only for each letter that is not already on the path.\n- `countNodes()`: return how many nodes the trie has, **not** counting the root.\n\nFor example, `cat` needs 3 nodes (c, a, t). Adding `car` then needs only 1 more (the r), because `c` and `a` are already there, so the trie has 4 nodes. Adding `cat` a second time creates nothing.\n\nHow the tests call it: `operations` lists the method names (the first is the constructor) and `values` the arguments for each; the expected list has `null` for calls that return nothing.",
		Constraints: []string{
			"0 <= word.length <= 50 (an empty word creates no nodes)",
			"word consists of lowercase English letters",
			"At most 10^4 calls to insert and countNodes",
		},
		Examples: []Example{
			{Input: "[\"Trie\",\"insert\",\"countNodes\",\"insert\",\"countNodes\",\"insert\",\"countNodes\"]\n[[],[\"cat\"],[],[\"car\"],[],[\"cat\"],[]]", Output: "[null,null,3,null,4,null,4]", Explanation: "cat creates c, a, t (3 nodes). car reuses c and a and adds r (4). Inserting cat again follows existing nodes and adds nothing (still 4)."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "countNodes", "insert", "countNodes", "insert", "countNodes"}, "values": [][]string{{}, {"cat"}, {}, {"car"}, {}, {"cat"}, {}}}, Expected: []interface{}{nil, nil, 3, nil, 4, nil, 4}, Hidden: false, Note: "example: cat is 3 nodes, car shares c and a, a repeat adds nothing"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "countNodes"}, "values": [][]string{{}, {}}}, Expected: []interface{}{nil, 0}, Hidden: false, Note: "an empty trie has no nodes besides the root"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "countNodes", "insert", "countNodes"}, "values": [][]string{{}, {"apple"}, {"app"}, {}, {"apply"}, {}}}, Expected: []interface{}{nil, nil, nil, 5, nil, 6}, Hidden: true, Note: "a word that is a prefix of another adds nothing; a sibling adds one node"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "countNodes"}, "values": [][]string{{}, {"dog"}, {"cat"}, {"bird"}, {}}}, Expected: []interface{}{nil, nil, nil, nil, 10}, Hidden: true, Note: "no shared letters: every letter is a new node"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "countNodes", "insert", "insert", "countNodes"}, "values": [][]string{{}, {"ab"}, {"ba"}, {}, {"aba"}, {"bab"}, {}}}, Expected: []interface{}{nil, nil, nil, 4, nil, nil, 6}, Hidden: true, Note: "the same letter at different depths or branches is a different node"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "countNodes", "insert", "insert", "insert", "countNodes"}, "values": [][]string{{}, {""}, {}, {"a"}, {"a"}, {"a"}, {}}}, Expected: []interface{}{nil, nil, 0, nil, nil, nil, 1}, Hidden: true, Note: "the empty word and repeated one-letter words"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "insert", "countNodes"}, "values": [][]string{{}, {"interview"}, {"internet"}, {"interval"}, {"into"}, {"in"}, {}}}, Expected: []interface{}{nil, nil, nil, nil, nil, nil, 15}, Hidden: true, Note: "a longer shared prefix with several branches off it"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "countNodes"}, "values": [][]string{{}, {"abc"}, {"abd"}, {"abe"}, {"acd"}, {}}}, Expected: []interface{}{nil, nil, nil, nil, nil, 7}, Hidden: true, Note: "shared nodes must keep earlier children when a new word walks through them"},
			{Input: trieDrillTLCountInput(5000, false), Expected: trieDrillTLCountExpected(5000, false), Hidden: true, Timeout: 5000, Note: "5000 words of 50 letters (about 240000 nodes), then 4999 countNodes calls: walking the whole trie per call is about 1.2 * 10^9 node visits and runs out of time; a counter kept by insert answers each call in O(1)"},
		},
		TimeComplexity:  "O(L) per insert, O(1) per countNodes",
		SpaceComplexity: "O(total letters inserted)",
		StarterCode:     "class Trie:\n    def __init__(self):\n        # Set up an empty trie (define your own node class)\n        pass\n\n    def insert(self, word):\n        pass\n\n    def countNodes(self):\n        pass",
		Harness:         Harness{Mode: "design"},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "When you insert a word that shares its first two letters with a word already stored, what should insert do at those two letters, and what at the third?"},
			{Level: 2, Type: "insight", Content: "Each node is a dict from a letter to a child node. insert walks from the root: if the letter is already a child, follow it; otherwise create the child (and count one new node) and follow that. A repeat insert only follows existing children, so it creates nothing. This is the structure Chapter 10 builds on.", ChapterRef: 10},
			{Level: 3, Type: "plan", Content: "1. Define a node class whose children is a fresh dict made in __init__.\n2. The Trie keeps a root node and a counter set to 0.\n3. insert: start at the root; for each letter, create the child if it is missing and add 1 to the counter; then step into the child.\n4. countNodes returns the counter."},
			{Level: 4, Type: "skeleton", Content: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n        self.nodes = 0\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in ____:\n                node.children[ch] = ____\n                self.nodes += 1\n            node = ____\n\n    def countNodes(self):\n        return self.nodes"},
		},
		Solution: Solution{
			Code:        "class TrieNode:\n    def __init__(self):\n        self.children = {}   # letter -> TrieNode\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n        self.nodes = 0       # nodes created, not counting the root\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n                self.nodes += 1\n            node = node.children[ch]\n\n    def countNodes(self):\n        return self.nodes",
			Explanation: "This is the bare structure behind every trie problem: a node is a dict of letters to child nodes, and insert walks from the root, reusing a child when it exists and creating it when it does not. Counting nodes makes the sharing visible. It builds on the hash maps of chapter 2 and the tree nodes of chapter 9, and the next drills add the end-of-word flag on top.",
			KeyInsight:  "Create a node only when the letter is missing from the current node's children. The number of nodes then equals the number of distinct prefixes stored, not the number of letters typed in.",
			WhyItWorks:  "Invariant: after any sequence of inserts, there is exactly one node for each distinct non-empty prefix of the stored words, and the path of letters from the root to that node spells the prefix. insert(word) walks the prefixes of word in order; a prefix that already has a node is followed, a prefix without one gets a new node (and the counter goes up by one). So the counter equals the number of distinct non-empty prefixes, which is the node count without the root.",
			CommonMistakes: []string{
				"Creating a new node for every letter of every word, for example by overwriting node.children[ch] with a fresh TrieNode each time. Then shared prefixes are duplicated, earlier branches are lost, and the count is the total number of letters typed in. Check ch not in node.children first.",
				"Counting the root as a node, so an empty trie reports 1. The root has no letter; only the nodes below it are counted.",
				"Giving every node the same children dict (a class attribute 'children = {}' instead of self.children = {} in __init__). All nodes then share one dict, and the counts and paths are wrong.",
			},
			TimeComplexity:  "O(L) per insert, O(1) per countNodes",
			SpaceComplexity: "O(total letters inserted)",
			Walkthrough: []WalkthroughStep{
				{Title: "Define the node", Explanation: "A node only needs a dict from a letter to the child node for that letter. Make it in __init__ so each node has its own.", CodeSnippet: "self.children = {}   # letter -> TrieNode", LineStart: 3, LineEnd: 3},
				{Title: "Start at the root", Explanation: "Every insert starts from the root, which stands for the empty prefix.", CodeSnippet: "node = self.root", LineStart: 12, LineEnd: 12},
				{Title: "Create the node only if it is missing", Explanation: "If the letter is already a child, the prefix is shared and nothing is created. Otherwise create it and count it.", CodeSnippet: "if ch not in node.children:\n    node.children[ch] = TrieNode()\n    self.nodes += 1", LineStart: 14, LineEnd: 16},
				{Title: "Step down", Explanation: "Move to the child for this letter, whether it was just created or already there, then handle the next letter.", CodeSnippet: "node = node.children[ch]", LineStart: 17, LineEnd: 17},
			},
			Alternatives: []AltSolution{
				{Name: "Count by walking the whole trie", Code: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n\n    def countNodes(self):\n        stack = [self.root]\n        total = -1                      # the root is not counted\n        while stack:\n            node = stack.pop()\n            total += 1\n            stack.extend(node.children.values())\n        return total", TooSlow: true, TimeComplexity: "O(L) per insert, O(nodes) per countNodes", SpaceComplexity: "O(nodes)", Explanation: "Instead of keeping a counter, visit every node with a stack and count them. It is slower per call, but it checks the structure itself rather than a number you maintain, which is a good way to debug a trie."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why does inserting 'car' after 'cat' create only one node?", Answer: "Because the trie stores prefixes, not words. The prefixes 'c' and 'ca' already have nodes from 'cat', so insert follows them; only 'car' is new. That sharing is why a trie answers prefix questions without comparing words one by one."},
			{Prompt: "Why does the trie never store the letter inside the node itself?", Answer: "The letter is the key of the edge in the parent's children dict, so the node's position already says which letter led to it. Storing it again would only duplicate what the path spells."},
		},
	},
	{
		ID:              "drill-trie-end-flag",
		Number:          0,
		Kind:            KindDrill,
		Order:           2,
		Title:           "Words Versus Prefixes: The End Flag",
		Slug:            "drill-trie-end-flag",
		Difficulty:      "Easy",
		Category:        "tries",
		Tags:            []string{"Trie", "Design", "String", "Foundations"},
		RelatedChapters: []int{10, 9, 2},
		Description:     "In a trie, a path of letters can exist without being a stored word: after inserting `apple`, the path a-p-p exists, but `app` was never inserted. To tell the two apart, each node carries a flag, usually called `is_end`, that says \"a stored word ends here\".\n\nWrite a class `Trie` with:\n\n- `insert(word)`: store `word`.\n- `contains(word)`: return `true` only if `word` itself was inserted (a path that merely passes through is not enough).\n- `longestWordPrefix(text)`: return the longest **stored word** that is a prefix of `text`, or `\"\"` if no stored word is a prefix of it. (A prefix of `text` is some number of its leading letters, so the answer is `text[:k]` for the largest `k` that is a stored word.) A stored word may be the whole of `text`.\n\nFor example, with `app` and `apple` stored, `longestWordPrefix(\"applesauce\")` is `\"apple\"`, and with only `apple` stored, `longestWordPrefix(\"application\")` is `\"\"` because `appl` is on the path but is not a stored word.\n\nHow the tests call it: `operations` lists the method names (the first is the constructor) and `values` the arguments for each; the expected list has `null` for calls that return nothing.",
		Constraints: []string{
			"1 <= word.length, text.length <= 50",
			"word and text consist of lowercase English letters",
			"At most 1000 calls in total",
		},
		Examples: []Example{
			{Input: "[\"Trie\",\"insert\",\"contains\",\"contains\",\"insert\",\"contains\",\"longestWordPrefix\"]\n[[],[\"apple\"],[\"apple\"],[\"app\"],[\"app\"],[\"app\"],[\"applesauce\"]]", Output: "[null,null,true,false,null,true,\"apple\"]", Explanation: "After inserting apple, contains('app') is false: the path exists but no word ends there. Once app is inserted it is true. Both app and apple are stored prefixes of applesauce, and apple is the longer one."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "contains", "contains", "insert", "contains", "longestWordPrefix"}, "values": [][]string{{}, {"apple"}, {"apple"}, {"app"}, {"app"}, {"app"}, {"applesauce"}}}, Expected: []interface{}{nil, nil, true, false, nil, true, "apple"}, Hidden: false, Note: "example: app is a path before it is a word; the longest stored prefix of applesauce is apple"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "contains", "longestWordPrefix"}, "values": [][]string{{}, {"a"}, {"abc"}}}, Expected: []interface{}{nil, false, ""}, Hidden: false, Note: "an empty trie contains nothing and has no stored prefix"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "longestWordPrefix", "longestWordPrefix", "longestWordPrefix"}, "values": [][]string{{}, {"apple"}, {"application"}, {"apple"}, {"apples"}}}, Expected: []interface{}{nil, nil, "", "apple", "apple"}, Hidden: true, Note: "the path appl exists but is not a word, so the answer is empty; the whole text may be the word"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "longestWordPrefix", "longestWordPrefix", "longestWordPrefix", "longestWordPrefix"}, "values": [][]string{{}, {"a"}, {"app"}, {"apple"}, {"applesauce"}, {"applause"}, {"art"}, {"b"}}}, Expected: []interface{}{nil, nil, nil, nil, "apple", "app", "a", ""}, Hidden: true, Note: "several stored prefixes: pick the longest, not the first one reached"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "contains", "contains", "contains", "contains"}, "values": [][]string{{}, {"cat"}, {"cattle"}, {"cat"}, {"catt"}, {"cattle"}, {"cattles"}}}, Expected: []interface{}{nil, nil, nil, true, false, true, false}, Hidden: true, Note: "contains is false on a path that is not a word and past the end of a word"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "longestWordPrefix", "longestWordPrefix", "longestWordPrefix"}, "values": [][]string{{}, {"go"}, {"gopher"}, {"gophers"}, {"goph"}, {"gone"}}}, Expected: []interface{}{nil, nil, nil, "gopher", "go", "go"}, Hidden: true, Note: "stop when the next letter is missing, but keep the best word found so far"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "contains", "contains", "longestWordPrefix"}, "values": [][]string{{}, {"ab"}, {"ab"}, {"ab"}, {"a"}, {"abab"}}}, Expected: []interface{}{nil, nil, nil, true, false, "ab"}, Hidden: true, Note: "inserting a word twice is harmless"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "longestWordPrefix", "longestWordPrefix", "longestWordPrefix", "contains"}, "values": [][]string{{}, {"tea"}, {"ten"}, {"to"}, {"tent"}, {"tex"}, {"t"}, {"te"}}}, Expected: []interface{}{nil, nil, nil, nil, "ten", "", "", false}, Hidden: true, Note: "the shared prefix te is not a word, and a text that falls off the trie has no match"},
		},
		TimeComplexity:  "O(L) per operation, L = length of the word or text",
		SpaceComplexity: "O(total letters inserted)",
		StarterCode:     "class Trie:\n    def __init__(self):\n        # Set up an empty trie (define your own node class)\n        pass\n\n    def insert(self, word):\n        pass\n\n    def contains(self, word):\n        pass\n\n    def longestWordPrefix(self, text):\n        pass",
		Harness:         Harness{Mode: "design"},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "After inserting only 'apple', the letters a-p-p are in the trie. What extra fact must a node remember so that contains('app') can answer no?"},
			{Level: 2, Type: "insight", Content: "Give every node a boolean is_end, set to True only on the last node of an inserted word. contains walks the path and returns the flag of the final node. For longestWordPrefix, walk along text and every time the node you reach has is_end, remember the length so far; stop when the next letter is missing. This is the 'mark the word end' and 'check the end flag' subgoals of Chapter 10.", ChapterRef: 10},
			{Level: 3, Type: "plan", Content: "1. insert: walk or create the path; set is_end on the last node.\n2. contains: walk the path, return False if a letter is missing, otherwise return the last node's is_end.\n3. longestWordPrefix: walk along text from the root, keeping best, the length of the longest stored word seen so far (start at 0).\n4. Stop at the first missing letter; the answer is text[:best], which is the empty string if nothing was seen."},
			{Level: 4, Type: "skeleton", Content: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        ____\n\n    def contains(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                return False\n            node = node.children[ch]\n        return ____\n\n    def longestWordPrefix(self, text):\n        node = self.root\n        best = 0\n        for i, ch in enumerate(text):\n            if ch not in node.children:\n                break\n            node = node.children[ch]\n            if ____:\n                best = i + 1\n        return text[:best]"},
		},
		Solution: Solution{
			Code:        "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False   # a stored word ends at this node\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        node.is_end = True\n\n    def contains(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                return False\n            node = node.children[ch]\n        return node.is_end\n\n    def longestWordPrefix(self, text):\n        node = self.root\n        best = 0                           # length of the longest stored word seen\n        for i, ch in enumerate(text):\n            if ch not in node.children:\n                break\n            node = node.children[ch]\n            if node.is_end:\n                best = i + 1\n        return text[:best]",
			Explanation: "Drill 1 stored only the shape of the trie. This drill adds the single flag that turns paths into words: is_end is set on the last node of an inserted word and nowhere else. contains is a walk followed by a flag check, and longestWordPrefix is the same walk that records the deepest flagged node it passes. Chapter 10's Implement Trie ladder problem uses exactly this flag for search, and dictionary-matching problems use the longest-prefix walk.",
			KeyInsight:  "A path existing only says some word starts that way. Whether a word ends at a node is a separate fact, so store it on the node and read it when the question is about whole words.",
			WhyItWorks:  "Invariant: the node reached by following the letters of s from the root has is_end == True exactly when s was inserted. insert sets the flag on the last node of the word and creates no other flags, so prefixes that were never inserted stay False, and a word that is a prefix of another keeps its flag when the longer word is inserted. contains(s) is that flag when the path exists and False when it does not. longestWordPrefix walks the path of text; every stored prefix of text is a flagged node on this single path, so remembering the deepest flagged node gives the longest stored word, and the walk ends at the first missing letter because nothing deeper can be a prefix of text.",
			CommonMistakes: []string{
				"Returning True from contains whenever the path exists. After inserting only 'apple', contains('app') would be True. Return the final node's is_end, not 'the walk did not fail'.",
				"Updating the answer in longestWordPrefix for every node on the path instead of only flagged nodes. With 'apple' stored, the text 'application' then returns 'appl', which is not a word. Only a node with is_end counts.",
				"Returning the first stored word found while walking instead of the deepest one. With 'app' and 'apple' stored, 'applesauce' must give 'apple', so keep walking and keep the latest match.",
			},
			TimeComplexity:  "O(L) per operation, L = length of the word or text",
			SpaceComplexity: "O(total letters inserted)",
			Walkthrough: []WalkthroughStep{
				{Title: "Mark the word end", Explanation: "Only the last node of the inserted word gets the flag; the nodes on the way stay unmarked.", CodeSnippet: "node.is_end = True", LineStart: 17, LineEnd: 17},
				{Title: "Walk the path", Explanation: "contains follows existing children only. A missing letter means the word cannot be stored.", CodeSnippet: "if ch not in node.children:\n    return False", LineStart: 22, LineEnd: 23},
				{Title: "Check the end flag", Explanation: "Reaching the node is not enough: the answer is whether a word ends exactly here.", CodeSnippet: "return node.is_end", LineStart: 25, LineEnd: 25},
				{Title: "Remember the deepest word end", Explanation: "While walking text, every flagged node is a stored word that is a prefix of text. Keep the length of the latest one.", CodeSnippet: "if node.is_end:\n    best = i + 1", LineStart: 34, LineEnd: 35},
				{Title: "Stop at the first gap", Explanation: "Once a letter is missing no longer prefix can match, so leave the loop and use the best length so far.", CodeSnippet: "if ch not in node.children:\n    break", LineStart: 31, LineEnd: 32},
			},
			Alternatives: []AltSolution{
				{Name: "A set of words, scanning prefixes", Code: "class Trie:\n    def __init__(self):\n        self.words = set()\n\n    def insert(self, word):\n        self.words.add(word)\n\n    def contains(self, word):\n        return word in self.words\n\n    def longestWordPrefix(self, text):\n        for k in range(len(text), -1, -1):     # longest first\n            if text[:k] in self.words:\n                return text[:k]\n        return \"\"", TimeComplexity: "O(L^2) for longestWordPrefix (slicing), O(L) for the others", SpaceComplexity: "O(total letters inserted)", Explanation: "Keep the words in a hash set and test each prefix of text from longest to shortest. It gives the same answers, but it hashes up to L different slices, each costing O(L), while the trie does the whole search in a single O(L) walk."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why is it not enough for contains to check that the path exists?", Answer: "A path exists for every prefix of every stored word. With only 'apple' stored, a-p-p exists, but 'app' was never inserted. The is_end flag is the extra information that says a word was inserted and ends at that node."},
			{Prompt: "What changes if the dictionary may contain the empty word?", Answer: "Insert would set is_end on the root, so the root's flag means the empty string is stored. contains('') would then return it, and longestWordPrefix would need to start with best = 0 only as the empty answer, which it already is, because text[:0] is the empty string."},
		},
	},
	{
		ID:              "drill-trie-counts",
		Number:          1804,
		Kind:            KindDrill,
		Order:           3,
		Title:           "Implement Trie II (Prefix Tree)",
		Slug:            "implement-trie-ii-prefix-tree",
		Difficulty:      "Medium",
		Category:        "tries",
		Tags:            []string{"Trie", "Design", "Hash Table", "String", "Foundations"},
		RelatedChapters: []int{10, 9, 2},
		Description:     "Words can be inserted more than once, and you want to know **how many** copies are stored, not just whether one is. Store a count on the nodes instead of a yes/no flag.\n\nImplement a class `Trie`:\n\n- `insert(word)`: add one copy of `word` (the same word may be inserted many times).\n- `countWordsEqualTo(word)`: return how many copies of `word` are stored.\n- `countWordsStartingWith(prefix)`: return how many stored copies of all words start with `prefix` (a word counts as starting with itself, and each copy counts once).\n- `erase(word)`: remove one copy of `word`. It is only called when at least one copy is stored.\n\nFor example, after inserting `apple` twice and `app` once, `countWordsEqualTo(\"apple\")` is 2 and `countWordsStartingWith(\"app\")` is 3. After `erase(\"apple\")`, those become 1 and 2.\n\nHow the tests call it: `operations` lists the method names (the first is the constructor) and `values` the arguments for each; the expected list has `null` for calls that return nothing.",
		Constraints: []string{
			"1 <= word.length, prefix.length <= 50",
			"word and prefix consist only of lowercase English letters",
			"erase is only called for a word with at least one stored copy",
			"At most 10^5 calls in total",
		},
		Examples: []Example{
			{Input: "[\"Trie\",\"insert\",\"insert\",\"countWordsEqualTo\",\"countWordsStartingWith\",\"erase\",\"countWordsEqualTo\",\"countWordsStartingWith\",\"erase\",\"countWordsStartingWith\"]\n[[],[\"apple\"],[\"apple\"],[\"apple\"],[\"app\"],[\"apple\"],[\"apple\"],[\"apple\"],[\"apple\"],[\"app\"]]", Output: "[null,null,null,2,2,null,1,1,null,0]", Explanation: "Two copies of apple are stored, so the equal count is 2 and every one of them starts with app. Each erase removes one copy: the counts drop to 1, and finally nothing starts with app."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "countWordsEqualTo", "countWordsStartingWith", "erase", "countWordsEqualTo", "countWordsStartingWith", "erase", "countWordsStartingWith"}, "values": [][]string{{}, {"apple"}, {"apple"}, {"apple"}, {"app"}, {"apple"}, {"apple"}, {"apple"}, {"apple"}, {"app"}}}, Expected: []interface{}{nil, nil, nil, 2, 2, nil, 1, 1, nil, 0}, Hidden: false, Note: "example: duplicates are counted, erase removes one copy at a time"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "countWordsEqualTo", "countWordsStartingWith"}, "values": [][]string{{}, {"a"}, {"a"}}}, Expected: []interface{}{nil, 0, 0}, Hidden: false, Note: "an empty trie counts zero for everything"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "countWordsEqualTo", "countWordsStartingWith", "countWordsStartingWith", "countWordsEqualTo"}, "values": [][]string{{}, {"app"}, {"apple"}, {"apple"}, {"app"}, {"app"}, {"appl"}, {"appl"}}}, Expected: []interface{}{nil, nil, nil, nil, 1, 3, 2, 0}, Hidden: true, Note: "a word and a longer word through it: equal counts differ from prefix counts"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "countWordsStartingWith", "countWordsStartingWith", "countWordsStartingWith", "countWordsStartingWith"}, "values": [][]string{{}, {"cat"}, {"car"}, {"cat"}, {"dog"}, {"ca"}, {"c"}, {"d"}, {"x"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, 3, 3, 1, 0}, Hidden: true, Note: "a prefix count adds up every word below it, including duplicates"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "erase", "countWordsEqualTo", "countWordsStartingWith", "erase", "countWordsEqualTo", "countWordsStartingWith", "countWordsEqualTo"}, "values": [][]string{{}, {"ab"}, {"abc"}, {"ab"}, {"ab"}, {"ab"}, {"ab"}, {"ab"}, {"ab"}, {"ab"}, {"abc"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, 1, 2, nil, 0, 1, 1}, Hidden: true, Note: "erasing copies of a word that is a prefix of another leaves the longer word counted"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "erase", "countWordsEqualTo", "countWordsStartingWith", "insert", "countWordsEqualTo"}, "values": [][]string{{}, {"x"}, {"x"}, {"x"}, {"x"}, {"x"}, {"x"}}}, Expected: []interface{}{nil, nil, nil, 0, 0, nil, 1}, Hidden: true, Note: "erase down to zero, then insert again"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "erase", "countWordsStartingWith", "countWordsStartingWith", "countWordsStartingWith", "countWordsEqualTo"}, "values": [][]string{{}, {"tree"}, {"trie"}, {"trip"}, {"trie"}, {"tri"}, {"tr"}, {"trie"}, {"tree"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, 1, 2, 0, 1}, Hidden: true, Note: "erase must lower the count on every node along the path, not just the last"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "erase", "countWordsEqualTo", "countWordsStartingWith", "countWordsEqualTo", "countWordsStartingWith"}, "values": [][]string{{}, {"a"}, {"a"}, {"a"}, {"a"}, {"a"}, {"a"}, {"aa"}, {"aa"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, 2, 2, 0, 0}, Hidden: true, Note: "one-letter words with many copies; a longer query than any stored word counts zero"},
			{Input: trieDrillTLPrefixCountInput(50000), Expected: trieDrillTLPrefixCountExpected(50000), Hidden: true, Timeout: 5000, Note: "50000 different words, then 49999 prefix counts: adding up the matching words in a Counter is about 2.5 * 10^9 checks and runs out of time; reading the prefix count stored on the trie node is O(L) per call"},
		},
		TimeComplexity:  "O(L) per operation",
		SpaceComplexity: "O(total letters inserted)",
		StarterCode:     "class Trie:\n    def __init__(self):\n        # Set up an empty trie (define your own node class)\n        pass\n\n    def insert(self, word):\n        pass\n\n    def countWordsEqualTo(self, word):\n        pass\n\n    def countWordsStartingWith(self, prefix):\n        pass\n\n    def erase(self, word):\n        pass",
		Harness:         Harness{Mode: "design"},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "You inserted 'apple' twice. If every node only holds a yes/no flag, what information is lost, and what could each node hold instead?"},
			{Level: 2, Type: "insight", Content: "Keep two counters on every node: end_count, how many copies of a word end here, and pass_count, how many inserted copies go through this node on their way down. countWordsEqualTo is the end_count of the word's node, and countWordsStartingWith is the pass_count of the prefix's node. erase walks the same path and subtracts 1 from each pass_count and from the last end_count. This is the 'walk the path' subgoal of Chapter 10 with numbers instead of a flag.", ChapterRef: 10},
			{Level: 3, Type: "plan", Content: "1. Node: children, pass_count = 0, end_count = 0.\n2. insert: walk or create the path; add 1 to pass_count on every node you step into; add 1 to end_count on the last node.\n3. A helper _walk(text) returns the node at the end of the path, or None.\n4. The two counting methods read a counter from that node (0 if the path is missing).\n5. erase: walk the existing path, subtract 1 from each pass_count, and subtract 1 from the last end_count."},
			{Level: 4, Type: "skeleton", Content: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.pass_count = 0\n        self.end_count = 0\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n            ____\n        ____\n\n    def _walk(self, text):\n        node = self.root\n        for ch in text:\n            if ch not in node.children:\n                return None\n            node = node.children[ch]\n        return node\n\n    def countWordsEqualTo(self, word):\n        node = self._walk(word)\n        return ____ if node else 0\n\n    def countWordsStartingWith(self, prefix):\n        node = self._walk(prefix)\n        return ____ if node else 0\n\n    def erase(self, word):\n        node = self.root\n        for ch in word:\n            node = node.children[ch]\n            ____\n        node.end_count -= 1"},
		},
		Solution: Solution{
			Code:        "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.pass_count = 0   # stored words that go through this node\n        self.end_count = 0    # stored words that end at this node\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n            node.pass_count += 1\n        node.end_count += 1\n\n    def _walk(self, text):\n        node = self.root\n        for ch in text:\n            if ch not in node.children:\n                return None\n            node = node.children[ch]\n        return node\n\n    def countWordsEqualTo(self, word):\n        node = self._walk(word)\n        return node.end_count if node else 0\n\n    def countWordsStartingWith(self, prefix):\n        node = self._walk(prefix)\n        return node.pass_count if node else 0\n\n    def erase(self, word):\n        node = self.root\n        for ch in word:\n            node = node.children[ch]\n            node.pass_count -= 1\n        node.end_count -= 1",
			Explanation: "Drill 2 stored a yes/no flag on each node; this drill stores counts, which answers 'how many' instead of 'is there one'. A node's pass_count is the number of stored copies whose path goes through it (so it is the answer to a prefix query), and end_count is the number that end exactly there (the answer to an equal query). Erasing is the same walk as inserting with subtraction. It is the multiset version of Implement Trie in chapter 10's ladder.",
			KeyInsight:  "Counts compose along a path: every word that starts with a prefix passes through the prefix's node, so one number stored on that node answers the prefix query without visiting anything below it.",
			WhyItWorks:  "Invariant: for the node n reached by the letters of s, pass_count(n) equals the number of stored copies of words that start with s, and end_count(n) equals the number of stored copies equal to s. insert adds one copy: it adds 1 to pass_count on each node of the word's path (every prefix of the word gains one copy) and 1 to end_count on the last node (only the word itself gains one copy). erase undoes exactly those changes for one copy, so the invariant holds after any mix of inserts and erases. Queries then read one number after an O(L) walk, and a missing path means no stored word starts that way, so 0.",
			CommonMistakes: []string{
				"Using a boolean is_end, so two copies of a word count as one and erasing one copy makes the word disappear. Use a counter on the node.",
				"Counting copies only on the last node and answering countWordsStartingWith by looking at that node alone, so words that continue past the prefix are missed. Keep a pass_count on every node (or add up the subtree).",
				"In erase, lowering only end_count and leaving the pass_count of the nodes on the path unchanged. The prefix counts then still include the erased copy.",
				"Not handling a query whose path does not exist: _walk returns None, and reading a counter from None crashes. Return 0 for a missing path.",
			},
			TimeComplexity:  "O(L) per operation",
			SpaceComplexity: "O(total letters inserted)",
			Walkthrough: []WalkthroughStep{
				{Title: "Give each node two counters", Explanation: "pass_count answers prefix questions and end_count answers equal-word questions.", CodeSnippet: "self.pass_count = 0   # stored words that go through this node\nself.end_count = 0    # stored words that end at this node", LineStart: 4, LineEnd: 5},
				{Title: "Count the path while inserting", Explanation: "Every node on the path gains one word passing through it.", CodeSnippet: "node = node.children[ch]\nnode.pass_count += 1", LineStart: 17, LineEnd: 18},
				{Title: "Count the word end", Explanation: "Only the last node gains a word that ends there.", CodeSnippet: "node.end_count += 1", LineStart: 19, LineEnd: 19},
				{Title: "Walk the path to answer a query", Explanation: "Return the node at the end of the path, or None when a letter is missing.", CodeSnippet: "if ch not in node.children:\n    return None", LineStart: 24, LineEnd: 25},
				{Title: "Read the right counter", Explanation: "Equal-to reads end_count; starting-with reads pass_count; a missing path is 0.", CodeSnippet: "return node.end_count if node else 0", LineStart: 31, LineEnd: 31},
				{Title: "Undo along the same path", Explanation: "erase subtracts one on every node of the path, and one from the end count.", CodeSnippet: "node.pass_count -= 1", LineStart: 41, LineEnd: 41},
			},
			Alternatives: []AltSolution{
				{Name: "A Counter of words", Code: "from collections import Counter\n\n\nclass Trie:\n    def __init__(self):\n        self.words = Counter()\n\n    def insert(self, word):\n        self.words[word] += 1\n\n    def countWordsEqualTo(self, word):\n        return self.words[word]\n\n    def countWordsStartingWith(self, prefix):\n        return sum(c for w, c in self.words.items() if w.startswith(prefix))\n\n    def erase(self, word):\n        self.words[word] -= 1", TooSlow: true, TimeComplexity: "O(1) for equal counts, O(N * L) for prefix counts over N distinct words", SpaceComplexity: "O(total letters inserted)", Explanation: "A hash map of word to count answers equal-to quickly but must scan every stored word for a prefix count. The trie's pass_count gives the same answer by reading one number."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why does the node for 'app' have pass_count 3 after inserting 'apple' twice and 'app' once?", Answer: "pass_count counts the stored copies that go through the node. Both copies of 'apple' continue past 'app', and the copy of 'app' ends there, so all three copies pass through it. end_count for that node is only 1, since only one copy ends at 'app'."},
			{Prompt: "How would you answer countWordsStartingWith if you kept only end_count?", Answer: "Visit every node in the subtree below the prefix's node and add up the end_counts. It works but costs time proportional to the size of the subtree, while the extra pass_count turns it into one lookup, at the price of updating the counter on every node of the path for each insert and erase."},
		},
	},
	{
		ID:              "drill-trie-autocomplete",
		Number:          0,
		Kind:            KindDrill,
		Order:           4,
		Title:           "Autocomplete: Words With a Prefix",
		Slug:            "drill-trie-autocomplete",
		Difficulty:      "Easy",
		Category:        "tries",
		Tags:            []string{"Trie", "Design", "Depth-First Search", "String", "Foundations"},
		RelatedChapters: []int{10, 9, 2},
		Description:     "Autocomplete is the classic use of a trie: type a prefix and list every stored word that starts with it. Once you have walked to the prefix's node, **every** word below that node starts with the prefix, so you only have to collect them by a depth-first search (DFS).\n\nWrite a class `Trie` with:\n\n- `insert(word)`: store `word` (inserting a word twice stores it once).\n- `wordsWithPrefix(prefix)`: return a list of all stored words that start with `prefix`, in **alphabetical (lexicographic) order**, each word once. A stored word counts as starting with itself. If no stored word starts with `prefix`, return an empty list.\n\nFor example, after inserting `car`, `cat`, `card` and `dog`, `wordsWithPrefix(\"ca\")` is `[\"car\", \"card\", \"cat\"]`: `car` comes before `card` because a word sorts before the longer words that start with it.\n\nRecursive solutions are accepted here: words are short, so the recursion depth is at most the word length.\n\nHow the tests call it: `operations` lists the method names (the first is the constructor) and `values` the arguments for each; the expected list has `null` for calls that return nothing.",
		Constraints: []string{
			"1 <= word.length, prefix.length <= 50",
			"word and prefix consist only of lowercase English letters",
			"At most 1000 calls in total",
		},
		Examples: []Example{
			{Input: "[\"Trie\",\"insert\",\"insert\",\"insert\",\"insert\",\"wordsWithPrefix\",\"wordsWithPrefix\",\"wordsWithPrefix\"]\n[[],[\"car\"],[\"cat\"],[\"card\"],[\"dog\"],[\"ca\"],[\"d\"],[\"x\"]]", Output: "[null,null,null,null,null,[\"car\",\"card\",\"cat\"],[\"dog\"],[]]", Explanation: "Walk to the node for c-a, then visit its children in alphabetical order. car ends first (r comes before t), then card is found below car, then cat. dog does not start with ca."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"car"}, {"cat"}, {"card"}, {"dog"}, {"ca"}, {"d"}, {"x"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, []string{"car", "card", "cat"}, []string{"dog"}, []string{}}, Hidden: false, Note: "example: a word sorts before the longer words that start with it"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "wordsWithPrefix"}, "values": [][]string{{}, {"a"}}}, Expected: []interface{}{nil, []string{}}, Hidden: false, Note: "an empty trie has no completions"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"banana"}, {"apple"}, {"band"}, {"app"}, {"ban"}, {"ban"}, {"a"}, {"b"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, nil, []string{"ban", "banana", "band"}, []string{"app", "apple"}, []string{"ban", "banana", "band"}}, Hidden: true, Note: "words were inserted out of order; the answer must still be alphabetical"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"apple"}, {"app"}, {"apple"}, {"apples"}, {"b"}}}, Expected: []interface{}{nil, nil, []string{"apple"}, []string{"apple"}, []string{}, []string{}}, Hidden: true, Note: "the path exists but the prefix is not a word; the whole word as a prefix; a longer query finds nothing"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"a"}, {"ab"}, {"abc"}, {"a"}, {"a"}, {"ab"}, {"abc"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, []string{"a", "ab", "abc"}, []string{"ab", "abc"}, []string{"abc"}}, Hidden: true, Note: "a chain of words, each a prefix of the next; the prefix itself is included and duplicates are not repeated"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"zebra"}, {"zoo"}, {"zeal"}, {"apple"}, {"z"}, {"ze"}, {"zo"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, []string{"zeal", "zebra", "zoo"}, []string{"zeal", "zebra"}, []string{"zoo"}}, Hidden: true, Note: "branches that end up out of letter order in the dict"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "insert", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"tea"}, {"ten"}, {"tent"}, {"to"}, {"team"}, {"te"}, {"ten"}, {"t"}}}, Expected: []interface{}{nil, nil, nil, nil, nil, nil, []string{"tea", "team", "ten", "tent"}, []string{"ten", "tent"}, []string{"tea", "team", "ten", "tent", "to"}}, Hidden: true, Note: "branching at several depths"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix", "wordsWithPrefix"}, "values": [][]string{{}, {"b"}, {"a"}, {"c"}, {"a"}, {"b"}, {"c"}, {"d"}}}, Expected: []interface{}{nil, nil, nil, nil, []string{"a"}, []string{"b"}, []string{"c"}, []string{}}, Hidden: true, Note: "one-letter words, each answering to its own letter"},
		},
		TimeComplexity:  "O(L + total letters of the answers) per call, plus sorting the children at each node",
		SpaceComplexity: "O(L + depth) beyond the trie, plus the output",
		StarterCode:     "class Trie:\n    def __init__(self):\n        # Set up an empty trie (define your own node class)\n        pass\n\n    def insert(self, word):\n        pass\n\n    def wordsWithPrefix(self, prefix):\n        pass",
		Harness:         Harness{Mode: "design"},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "Once you have walked to the node for the prefix, which stored words are below it, and in what order do you want to visit its children so the answers come out alphabetical?"},
			{Level: 2, Type: "insight", Content: "Walk the prefix first (return [] if a letter is missing). Then run a DFS from that node that carries the word spelled so far: if the node is a word end, add the spelled word; then visit the children in sorted letter order. Visiting a node's own end flag before its children makes a short word come before the longer words that start with it. This is Chapter 10's 'walk the path' followed by a DFS from chapter 8.", ChapterRef: 10},
			{Level: 3, Type: "plan", Content: "1. Walk the letters of prefix from the root; if one is missing return an empty list.\n2. Write collect(node, path): if node.is_end, append path to the answer.\n3. Then for each letter in sorted(node.children), call collect on that child with path + letter.\n4. Start with collect(prefix_node, prefix) and return the list."},
			{Level: 4, Type: "skeleton", Content: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        node.is_end = True\n\n    def wordsWithPrefix(self, prefix):\n        node = self.root\n        for ch in prefix:\n            if ch not in node.children:\n                return ____\n            node = node.children[ch]\n        words = []\n\n        def collect(current, path):\n            if current.is_end:\n                ____\n            for ch in ____:\n                collect(current.children[ch], path + ch)\n\n        collect(node, prefix)\n        return words"},
		},
		Solution: Solution{
			Code:        "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        node.is_end = True\n\n    def wordsWithPrefix(self, prefix):\n        node = self.root\n        for ch in prefix:                          # walk to the prefix's node\n            if ch not in node.children:\n                return []\n            node = node.children[ch]\n        words = []\n\n        def collect(current, path):\n            if current.is_end:\n                words.append(path)\n            for ch in sorted(current.children):    # alphabetical order\n                collect(current.children[ch], path + ch)\n\n        collect(node, prefix)\n        return words",
			Explanation: "This drill uses what the trie is for: after an O(L) walk to the prefix, everything below that node is an answer, and a depth-first search that visits children in sorted order lists them alphabetically with no extra sorting of the words. It builds on the end flag of drill 2, and the DFS over children is the same shape as the traversals in Word Search II and Add and Search Words in the ladder.",
			KeyInsight:  "Alphabetical order of words is the order of a DFS that tests the node's own end flag first and then visits its children in sorted letter order, because a word comes before its extensions and branches are compared letter by letter.",
			WhyItWorks:  "Every stored word that starts with prefix is a path below the prefix's node, and every path below it spells such a word, so the DFS visits exactly the right words and each end node once (duplicates were merged at insert time). The order is lexicographic: two different words below the node first differ at some branching node, and the DFS visits the smaller letter's whole subtree before the larger, while a word that is a prefix of another is appended before its children are explored. A missing letter on the prefix path means nothing starts with it, so the answer is empty.",
			CommonMistakes: []string{
				"Visiting children in dict (insertion) order. The words then come out in the order they were first inserted, not alphabetically. Loop over sorted(node.children).",
				"Forgetting to add the prefix itself when it is a stored word, because the DFS only starts from the children. Test the prefix node's is_end too (collect checks the node it is given).",
				"Checking children before the node's own end flag, so 'car' is listed after 'card'. Append the word first, then explore the children.",
				"Returning None, or crashing, when the prefix is not in the trie. Return an empty list when a letter of the prefix is missing.",
			},
			TimeComplexity:  "O(L + total letters of the answers) per call, plus sorting the children at each node",
			SpaceComplexity: "O(L + depth) beyond the trie, plus the output",
			Walkthrough: []WalkthroughStep{
				{Title: "Walk to the prefix", Explanation: "Follow the prefix's letters from the root; if one is missing, nothing starts with the prefix.", CodeSnippet: "if ch not in node.children:\n    return []", LineStart: 22, LineEnd: 23},
				{Title: "Collect a word at a word end", Explanation: "The path spelled so far is a stored word when the node's flag is set. Add it before visiting children so shorter words come first.", CodeSnippet: "if current.is_end:\n    words.append(path)", LineStart: 28, LineEnd: 29},
				{Title: "Visit children alphabetically", Explanation: "Sorted letters give alphabetical order; path + ch extends the spelled word.", CodeSnippet: "for ch in sorted(current.children):    # alphabetical order\n    collect(current.children[ch], path + ch)", LineStart: 30, LineEnd: 31},
				{Title: "Start from the prefix node", Explanation: "Begin the DFS at the prefix's node, with the prefix as the word spelled so far.", CodeSnippet: "collect(node, prefix)", LineStart: 33, LineEnd: 33},
			},
			Alternatives: []AltSolution{
				{Name: "A sorted list of words", Code: "import bisect\n\n\nclass Trie:\n    def __init__(self):\n        self.words = []\n\n    def insert(self, word):\n        i = bisect.bisect_left(self.words, word)\n        if i == len(self.words) or self.words[i] != word:\n            self.words.insert(i, word)\n\n    def wordsWithPrefix(self, prefix):\n        i = bisect.bisect_left(self.words, prefix)\n        out = []\n        while i < len(self.words) and self.words[i].startswith(prefix):\n            out.append(self.words[i])\n            i += 1\n        return out", TimeComplexity: "O(N) per insert (list shift), O(log N + answer) per query", SpaceComplexity: "O(total letters inserted)", Explanation: "A sorted list keeps words in order, and all words with a prefix sit together right after the prefix's position. It also works; the trie's advantage is that insertion costs O(L) rather than shifting a list, and it generalises to the wildcard and grid searches later in the ladder."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why does a word come out before the longer words that start with it?", Answer: "The DFS appends a node's word before it visits that node's children, and every longer word with that prefix lives in those children. So 'car' is added when the DFS is at its node, and 'card' only afterwards."},
			{Prompt: "What changes if you only needed the count of words with the prefix, not the list?", Answer: "Nothing needs to be listed or sorted: keep a count on each node (drill 3) and read it after the walk, which makes it O(L) instead of the size of the answer."},
		},
	},
	{
		ID:              "drill-trie-delete",
		Number:          0,
		Kind:            KindDrill,
		Order:           5,
		Title:           "Delete a Word and Prune Dead Branches",
		Slug:            "drill-trie-delete",
		Difficulty:      "Medium",
		Category:        "tries",
		Tags:            []string{"Trie", "Design", "String", "Foundations"},
		RelatedChapters: []int{10, 9, 2},
		Description:     "Removing a word from a trie takes more care than adding one, because its path may be **shared** with other words. Clearing the end flag is enough to make the word disappear, but it leaves a dead branch behind: nodes that no stored word uses any more. A tidy delete also removes those nodes, and only those.\n\nWrite a class `Trie` with:\n\n- `insert(word)`: store `word`.\n- `contains(word)`: `true` only if `word` itself is stored.\n- `startsWith(prefix)`: `true` if some stored word starts with `prefix`.\n- `countNodes()`: the number of nodes, not counting the root.\n- `delete(word)`: if `word` is stored, remove it and **every node that no remaining word needs**, then return `true`. If `word` is not stored (it may be only a prefix of a stored word, or absent), change nothing and return `false`.\n\nA node is still needed when it ends another stored word or has a child leading to one. For example, with `app` and `apple` stored, `delete(\"apple\")` removes the nodes l and e but keeps a-p-p, since `app` ends there; `delete(\"app\")` instead removes no nodes, because `apple` still needs the whole path.\n\nHow the tests call it: `operations` lists the method names (the first is the constructor) and `values` the arguments for each; the expected list has `null` for calls that return nothing.",
		Constraints: []string{
			"1 <= word.length, prefix.length <= 50",
			"word and prefix consist only of lowercase English letters",
			"At most 10^4 calls in total",
		},
		Examples: []Example{
			{Input: "[\"Trie\",\"insert\",\"insert\",\"countNodes\",\"delete\",\"countNodes\",\"contains\",\"startsWith\",\"delete\",\"countNodes\"]\n[[],[\"app\"],[\"apple\"],[],[\"apple\"],[],[\"app\"],[\"appl\"],[\"app\"],[]]", Output: "[null,null,null,5,true,3,true,false,true,0]", Explanation: "With app and apple stored there are 5 nodes. delete(apple) clears the end flag on e, then removes e and l because nothing needs them; a-p-p stay because app ends at the second p. The trie has 3 nodes, and deleting app then removes those too."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "countNodes", "delete", "countNodes", "contains", "startsWith", "delete", "countNodes"}, "values": [][]string{{}, {"app"}, {"apple"}, {}, {"apple"}, {}, {"app"}, {"appl"}, {"app"}, {}}}, Expected: []interface{}{nil, nil, nil, 5, true, 3, true, false, true, 0}, Hidden: false, Note: "example: deleting apple prunes l and e but keeps app; deleting app then empties the trie"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "delete", "countNodes"}, "values": [][]string{{}, {"a"}, {}}}, Expected: []interface{}{nil, false, 0}, Hidden: false, Note: "deleting from an empty trie changes nothing"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "delete", "countNodes", "contains", "contains", "startsWith"}, "values": [][]string{{}, {"app"}, {"apple"}, {"app"}, {}, {"app"}, {"apple"}, {"app"}}}, Expected: []interface{}{nil, nil, nil, true, 5, false, true, true}, Hidden: true, Note: "deleting a word that is a prefix of another keeps every node"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "delete", "countNodes", "contains", "delete", "countNodes", "contains"}, "values": [][]string{{}, {"apple"}, {"app"}, {}, {"apple"}, {"apples"}, {}, {"apple"}}}, Expected: []interface{}{nil, nil, false, 5, true, false, 5, true}, Hidden: true, Note: "a prefix that is not a word, and a word longer than any stored, cannot be deleted"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "delete", "countNodes", "contains", "startsWith", "contains", "startsWith"}, "values": [][]string{{}, {"cat"}, {"car"}, {"dog"}, {"cat"}, {}, {"car"}, {"ca"}, {"cat"}, {"cat"}}}, Expected: []interface{}{nil, nil, nil, nil, true, 6, true, true, false, false}, Hidden: true, Note: "only the unshared t is pruned; the shared ca stays"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "delete", "countNodes", "startsWith", "insert", "countNodes", "contains"}, "values": [][]string{{}, {"cat"}, {"cat"}, {}, {"c"}, {"cat"}, {}, {"cat"}}}, Expected: []interface{}{nil, nil, true, 0, false, nil, 3, true}, Hidden: true, Note: "deleting the only word empties the trie, and it can be refilled"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "delete", "countNodes", "delete", "countNodes", "delete", "countNodes", "delete"}, "values": [][]string{{}, {"a"}, {"ab"}, {"abc"}, {"abc"}, {}, {"ab"}, {}, {"a"}, {}, {"a"}}}, Expected: []interface{}{nil, nil, nil, nil, true, 2, true, 1, true, 0, false}, Hidden: true, Note: "a chain of words peels off from the longest end; deleting twice returns false the second time"},
			{Input: map[string]interface{}{"operations": []string{"Trie", "insert", "insert", "insert", "delete", "countNodes", "contains", "contains", "contains", "delete", "delete", "countNodes"}, "values": [][]string{{}, {"abc"}, {"abd"}, {"abe"}, {"abd"}, {}, {"abc"}, {"abe"}, {"abd"}, {"abc"}, {"abe"}, {}}}, Expected: []interface{}{nil, nil, nil, nil, true, 4, true, true, false, true, true, 0}, Hidden: true, Note: "pruning stops at the branching node while siblings remain, and runs all the way once they are gone"},
			{Input: trieDrillTLCountInput(5000, true), Expected: trieDrillTLCountExpected(5000, true), Hidden: true, Timeout: 5000, Note: "5000 words of 50 letters (about 240000 nodes), one delete, then 4998 countNodes calls: counting the nodes recursively per call is over 10^9 node visits and runs out of time; a counter kept by insert and delete answers each call in O(1)"},
		},
		TimeComplexity:  "O(L) per operation",
		SpaceComplexity: "O(L) for the path beyond the trie",
		StarterCode:     "class Trie:\n    def __init__(self):\n        # Set up an empty trie (define your own node class)\n        pass\n\n    def insert(self, word):\n        pass\n\n    def contains(self, word):\n        pass\n\n    def startsWith(self, prefix):\n        pass\n\n    def countNodes(self):\n        pass\n\n    def delete(self, word):\n        pass",
		Harness:         Harness{Mode: "design"},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "After deleting 'apple' from a trie that also holds 'app', which of its five nodes can be thrown away, and which node tells you where to stop?"},
			{Level: 2, Type: "insight", Content: "First check the word is stored (contains); if not, return False. Then clear the end flag on its last node. A node can be removed when it is no longer a word end and has no children, and removing it may leave its parent in the same state, so work from the last node upwards and stop at the first node that is still needed. To go upwards, keep the list of nodes you passed on the way down. This is the 'walk the path' subgoal of Chapter 10 run in both directions.", ChapterRef: 10},
			{Level: 3, Type: "plan", Content: "1. If the word is not stored, return False without touching anything.\n2. Walk down the word, saving every node in a list path (the root first).\n3. Clear is_end on the last node.\n4. From the last letter back to the first: look at the node; if it is a word end or still has children, stop; otherwise delete it from its parent's children and subtract 1 from the node count.\n5. Return True."},
			{Level: 4, Type: "skeleton", Content: "    def delete(self, word):\n        if not self.contains(word):\n            return ____\n        path = [self.root]\n        for ch in word:\n            path.append(path[-1].children[ch])\n        path[-1].is_end = ____\n        for i in range(len(word), 0, -1):\n            node = path[i]\n            if node.is_end or ____:\n                break\n            del path[i - 1].children[word[i - 1]]\n            self.nodes -= 1\n        return True"},
		},
		Solution: Solution{
			Code:        "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n        self.nodes = 0\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n                self.nodes += 1\n            node = node.children[ch]\n        node.is_end = True\n\n    def contains(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                return False\n            node = node.children[ch]\n        return node.is_end\n\n    def startsWith(self, prefix):\n        node = self.root\n        for ch in prefix:\n            if ch not in node.children:\n                return False\n            node = node.children[ch]\n        return True\n\n    def countNodes(self):\n        return self.nodes\n\n    def delete(self, word):\n        if not self.contains(word):\n            return False\n        path = [self.root]                       # the nodes from the root down\n        for ch in word:\n            path.append(path[-1].children[ch])\n        path[-1].is_end = False                  # the word is gone\n        for i in range(len(word), 0, -1):        # prune dead branches, bottom up\n            node = path[i]\n            if node.is_end or node.children:\n                break                            # still needed by another word\n            del path[i - 1].children[word[i - 1]]\n            self.nodes -= 1\n        return True",
			Explanation: "Insert only ever adds nodes, so every node is on some stored word's path. Delete has to restore that invariant: after clearing the word's end flag, the nodes at the bottom of its path may belong to no word any more. Pruning from the bottom up, and stopping at the first node that still ends a word or still branches, removes exactly the dead tail and nothing a different word needs. It extends the countNodes bookkeeping of drill 1 and the end flag of drill 2.",
			KeyInsight:  "A node is dead when it is not a word end and has no children. Removing a dead node can make its parent dead, so prune upwards from the word's last node and stop at the first node that is still needed.",
			WhyItWorks:  "Invariant: every node in the trie lies on the path of at least one stored word (equivalently, every leaf is a word end). Clearing is_end on the last node of the deleted word can break this only along the tail of that path. Walking upwards, a node with no children that is not a word end lies on no stored word, so it is deleted, and the same test is then asked of its parent. The first node that has a child (another word continues below it) or is a word end (another word ends there) is needed, and so are all its ancestors, so we stop. Nothing outside the word's path is touched, and a word that is only a prefix, or absent, fails contains, so nothing changes.",
			CommonMistakes: []string{
				"Deleting the whole path of the word without checking whether other words share it. Deleting 'cat' would also remove the c and a that 'car' needs. Stop pruning at the first node that has children or ends a word.",
				"Only clearing the end flag and never removing nodes, so countNodes still counts the dead branch. The tests check the node count after a delete.",
				"Deleting a word that is only a prefix (the path exists but is_end is False) and returning True, or worse, clearing its nodes. Check contains first and return False without changing anything.",
				"Pruning a node that still ends another word, such as removing the 'app' nodes when deleting 'apple'. Test is_end as well as children.",
			},
			TimeComplexity:  "O(L) per operation",
			SpaceComplexity: "O(L) for the path beyond the trie",
			Walkthrough: []WalkthroughStep{
				{Title: "Reject a word that isn't stored", Explanation: "A prefix or an absent word must change nothing, so check it first.", CodeSnippet: "if not self.contains(word):\n    return False", LineStart: 41, LineEnd: 42},
				{Title: "Remember the path down", Explanation: "To remove a node you need its parent, so keep every node passed on the way down.", CodeSnippet: "path = [self.root]                       # the nodes from the root down\nfor ch in word:\n    path.append(path[-1].children[ch])", LineStart: 43, LineEnd: 45},
				{Title: "Clear the end flag", Explanation: "The word is gone as soon as its last node stops being a word end.", CodeSnippet: "path[-1].is_end = False", LineStart: 46, LineEnd: 46},
				{Title: "Prune upwards while the node is dead", Explanation: "Walk the path from the bottom. A node with a child or a word end is still needed, so stop there.", CodeSnippet: "if node.is_end or node.children:\n    break", LineStart: 49, LineEnd: 50},
				{Title: "Remove the dead node", Explanation: "Delete it from its parent's children and keep the node count in step.", CodeSnippet: "del path[i - 1].children[word[i - 1]]\nself.nodes -= 1", LineStart: 51, LineEnd: 52},
			},
			Alternatives: []AltSolution{
				{Name: "Recursive delete", Code: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        node.is_end = True\n\n    def contains(self, word):\n        node = self.root\n        for ch in word:\n            if ch not in node.children:\n                return False\n            node = node.children[ch]\n        return node.is_end\n\n    def startsWith(self, prefix):\n        node = self.root\n        for ch in prefix:\n            if ch not in node.children:\n                return False\n            node = node.children[ch]\n        return True\n\n    def countNodes(self):\n        def count(node):\n            return sum(1 + count(child) for child in node.children.values())\n        return count(self.root)\n\n    def delete(self, word):\n        if not self.contains(word):\n            return False\n\n        def remove(node, i):\n            # returns True when this node can be removed from its parent\n            if i == len(word):\n                node.is_end = False\n            else:\n                child = node.children[word[i]]\n                if remove(child, i + 1):\n                    del node.children[word[i]]\n            return not node.is_end and not node.children\n\n        remove(self.root, 0)\n        return True", TooSlow: true, TimeComplexity: "O(L) per delete, O(nodes) per countNodes", SpaceComplexity: "O(L) recursion depth", Explanation: "The recursive version lets each call report 'I am now dead' to its parent, which then removes the child on the way back up. It does the same pruning without storing the path, and counts nodes by traversal rather than with a counter."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why does deleting 'app' from a trie holding 'app' and 'apple' remove no nodes?", Answer: "Clearing the flag at the second p makes 'app' no longer a word, but that node still has the child l leading to 'apple'. A node with a child is needed, so pruning stops immediately and every node stays."},
			{Prompt: "Why prune from the bottom of the path upwards instead of from the top down?", Answer: "Whether a node is dead depends on its children, and those are only known after the nodes below have been dealt with. Going upwards, each step can ask 'has no children and no flag?' knowing the answer for everything beneath it; going down you would have to look ahead along the whole path."},
		},
	},
	{
		ID:              "drill-trie-longest-common-prefix",
		Number:          14,
		Kind:            KindDrill,
		Order:           6,
		Title:           "Longest Common Prefix",
		Slug:            "longest-common-prefix",
		Difficulty:      "Easy",
		Category:        "tries",
		Tags:            []string{"String", "Trie", "Foundations"},
		RelatedChapters: []int{10, 9, 2},
		Description:     "Given a list of strings, return the longest string that is a prefix of **every** string in the list. If they share no first letter, return the empty string `\"\"`.\n\nSolve it with a trie: insert every string, then walk down from the root. The common prefix is the path that has no branching in it: the walk keeps going while the current node has exactly one child, and it must also stop at a node where some string ends, because that string cannot be extended any further.\n\nFor example, `[\"flower\", \"flow\", \"flight\"]` has the common prefix `\"fl\"` (the trie branches after `fl`), and `[\"dog\", \"racecar\", \"car\"]` has none, so the answer is `\"\"`. For `[\"ab\", \"abc\"]` the answer is `\"ab\"`: the string `ab` ends there.\n\nThis is the first drill that uses a trie to answer a question about a whole list, which is what the tries ladder does next.",
		Constraints: []string{
			"1 <= strs.length <= 200",
			"0 <= strs[i].length <= 200",
			"strs[i] consists of lowercase English letters (an empty string is allowed)",
		},
		Examples: []Example{
			{Input: "strs = [\"flower\", \"flow\", \"flight\"]", Output: "\"fl\"", Explanation: "Inserting all three strings gives one path f-l, then a branch into o (flower, flow) and i (flight). The walk goes down while there is a single child, so it collects f and l and stops at the branch."},
		},
		TestCases: []TestCase{
			{Input: map[string]interface{}{"strs": []string{"flower", "flow", "flight"}}, Expected: "fl", Hidden: false, Note: "example: the trie branches after fl"},
			{Input: map[string]interface{}{"strs": []string{"dog", "racecar", "car"}}, Expected: "", Hidden: false, Note: "no common first letter, so the answer is empty"},
			{Input: map[string]interface{}{"strs": []string{"ab", "abc"}}, Expected: "ab", Hidden: true, Note: "one string is a prefix of the other: the walk must stop at the word end"},
			{Input: map[string]interface{}{"strs": []string{"interview"}}, Expected: "interview", Hidden: true, Note: "a single string is its own common prefix"},
			{Input: map[string]interface{}{"strs": []string{"same", "same", "same"}}, Expected: "same", Hidden: true, Note: "identical strings: the whole string, with no branch anywhere"},
			{Input: map[string]interface{}{"strs": []string{"abc", "", "abd"}}, Expected: "", Hidden: true, Note: "an empty string makes the prefix empty"},
			{Input: map[string]interface{}{"strs": []string{"", ""}}, Expected: "", Hidden: true, Note: "all empty strings"},
			{Input: map[string]interface{}{"strs": []string{"trie", "tried", "tries", "trial"}}, Expected: "tri", Hidden: true, Note: "branches deep in the trie: the prefix is tri"},
			{Input: map[string]interface{}{"strs": []string{"car", "cart", "carton", "cars"}}, Expected: "car", Hidden: true, Note: "the shortest string equals the common prefix"},
		},
		TimeComplexity:  "O(S) where S is the total number of letters",
		SpaceComplexity: "O(S) for the trie",
		StarterCode:     "def longestCommonPrefix(strs):\n    # Build a trie from strs, then walk down from the root\n    pass",
		Harness:         Harness{},
		Hints: []Hint{
			{Level: 1, Type: "nudge", Content: "In a trie of all the strings, what does the path from the root look like for exactly as long as every string still agrees, and what does it look like the moment two strings differ?"},
			{Level: 2, Type: "insight", Content: "The common prefix is the unbranched path from the root. Build the trie, then walk down from the root while the current node has exactly one child. Also stop when the node is a word end: that string is finished, so no longer prefix is shared by all. This is the 'walk the path' subgoal of Chapter 10, with the end flag from drill 2 deciding when to stop.", ChapterRef: 10},
			{Level: 3, Type: "plan", Content: "1. Insert every string into a trie, marking the end of each.\n2. Start at the root with an empty prefix.\n3. While the current node has exactly one child and is not a word end: append that child's letter to the prefix and step into the child.\n4. Return the prefix as a string."},
			{Level: 4, Type: "skeleton", Content: "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\ndef longestCommonPrefix(strs):\n    root = TrieNode()\n    for word in strs:\n        node = root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        node.is_end = True\n\n    prefix = []\n    node = root\n    while len(node.children) == ____ and not ____:\n        ch = next(iter(node.children))\n        prefix.append(ch)\n        node = ____\n    return \"\".join(prefix)"},
		},
		Solution: Solution{
			Code:        "class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\n\ndef longestCommonPrefix(strs):\n    root = TrieNode()\n    for word in strs:                          # build one trie from every string\n        node = root\n        for ch in word:\n            if ch not in node.children:\n                node.children[ch] = TrieNode()\n            node = node.children[ch]\n        node.is_end = True\n\n    prefix = []\n    node = root\n    while len(node.children) == 1 and not node.is_end:   # no branch, no word ends\n        ch = next(iter(node.children))\n        prefix.append(ch)\n        node = node.children[ch]\n    return \"\".join(prefix)",
			Explanation: "This is the first use of a trie to answer a question about a whole list rather than to build a structure. After inserting every string, the common prefix is exactly the part of the trie where there is no choice to make: one child, and no string ending. It combines the structure of drill 1 with the end flag of drill 2, and it is the kind of walk used in Implement Trie and Add and Search Words later in the ladder.",
			KeyInsight:  "A letter belongs to the common prefix exactly when every string passes through it, which in the trie means the node has only one child and no string stops before going on. The first node that breaks either condition is where the prefix ends.",
			WhyItWorks:  "Claim: the walk's path spells the longest common prefix. By induction on the depth, every string passes through the node reached after k letters as long as the walk has not stopped. If that node has exactly one child and no string ends at it, every string continues with the same next letter, so that letter is common and the walk takes it. If it has two or more children, two strings differ at the next letter. If a string ends there, that string has no next letter. In both stopping cases the prefix cannot be extended, and every shorter prefix on the path was already accepted, so the result is the longest.",
			CommonMistakes: []string{
				"Walking while there is one child but ignoring the end flag. With ['ab', 'abc'], the node after b has exactly one child c, so the walk continues and returns 'abc', which 'ab' does not start with. Stop at a node where a string ends.",
				"Stopping at the first branch but not at the first word end, or the other way round. Both conditions end the common prefix; check len(children) == 1 and not is_end on every step.",
				"Handling the empty string badly: an empty string in the list marks the root as a word end, so the walk must stop at once and return ''. Mark is_end on the root for an empty string rather than skipping it.",
			},
			TimeComplexity:  "O(S) where S is the total number of letters",
			SpaceComplexity: "O(S) for the trie",
			Walkthrough: []WalkthroughStep{
				{Title: "Build one trie from every string", Explanation: "Each string is inserted letter by letter, with the end flag on its last node. An empty string marks the root itself.", CodeSnippet: "node.is_end = True", LineStart: 15, LineEnd: 15},
				{Title: "Start at the root", Explanation: "The prefix starts empty, standing at the root.", CodeSnippet: "prefix = []\nnode = root", LineStart: 17, LineEnd: 18},
				{Title: "Go on only while nothing differs", Explanation: "Exactly one child means all strings agree on the next letter; a word end means a string has no next letter.", CodeSnippet: "while len(node.children) == 1 and not node.is_end:   # no branch, no word ends", LineStart: 19, LineEnd: 19},
				{Title: "Take the shared letter", Explanation: "Append the only child's letter and step into it.", CodeSnippet: "prefix.append(ch)\nnode = node.children[ch]", LineStart: 21, LineEnd: 22},
			},
			Alternatives: []AltSolution{
				{Name: "Compare the smallest and largest strings", Code: "def longestCommonPrefix(strs):\n    first, last = min(strs), max(strs)      # the two strings that differ most\n    i = 0\n    while i < len(first) and i < len(last) and first[i] == last[i]:\n        i += 1\n    return first[:i]", TimeComplexity: "O(S) to find min and max, O(L) to compare", SpaceComplexity: "O(1) extra", Explanation: "Sorting order puts the two most different strings at the ends, so the common prefix of the whole list is the common prefix of just the smallest and the largest string. No trie is needed, which is neat, but the trie version generalises to questions like autocomplete and counting prefixes."},
			},
		},
		SelfCheck: []SelfCheck{
			{Prompt: "Why must the walk stop at a node where some string ends, even if it has just one child?", Answer: "A string that ends at that node has no next letter, so a longer prefix cannot be a prefix of that string. With ['ab', 'abc'], the b node has only the child c, but 'ab' stops there, so the common prefix is 'ab'."},
			{Prompt: "When is the trie approach better than comparing the first and last strings in sorted order?", Answer: "For a single query the sorted comparison is simpler and uses O(1) extra space. The trie pays off when the same set of words answers many different prefix questions, such as autocomplete, because it is built once and each query reads it in O(L)."},
		},
	},
}

func init() {
	EmbeddedProblems = append(EmbeddedProblems, TriesDrills...)
}

// trieDrillTLWords are n distinct 50-letter words: 3 letters that spell i in
// base 26, then 47 a's, so each word has a 47-node tail of its own.
func trieDrillTLWords(n int) []string {
	tail := make([]byte, 47)
	for i := range tail {
		tail[i] = 'a'
	}
	words := make([]string, n)
	for i := range words {
		words[i] = string([]byte{byte('a' + i/676%26), byte('a' + i/26%26), byte('a' + i%26)}) + string(tail)
	}
	return words
}

// trieDrillTLNodes counts the trie nodes (root excluded) for a set of words:
// in sorted order each word adds the letters past its common prefix with the
// word before it.
func trieDrillTLNodes(words []string) int {
	sorted := append([]string(nil), words...)
	sort.Strings(sorted)
	total, prev := 0, ""
	for _, w := range sorted {
		k := 0
		for k < len(w) && k < len(prev) && w[k] == prev[k] {
			k++
		}
		total += len(w) - k
		prev = w
	}
	return total
}

// trieDrillTLCountInput inserts n words, then (with del) deletes the first
// one, then calls countNodes until there are 2n - 1 calls after the
// constructor.
func trieDrillTLCountInput(n int, del bool) map[string]interface{} {
	ops := []string{"Trie"}
	vals := [][]string{{}}
	for _, w := range trieDrillTLWords(n) {
		ops = append(ops, "insert")
		vals = append(vals, []string{w})
	}
	if del {
		ops = append(ops, "delete")
		vals = append(vals, []string{trieDrillTLWords(1)[0]})
	}
	for len(ops) < 2*n {
		ops = append(ops, "countNodes")
		vals = append(vals, []string{})
	}
	return map[string]interface{}{"operations": ops, "values": vals}
}

func trieDrillTLCountExpected(n int, del bool) []interface{} {
	words := trieDrillTLWords(n)
	out := make([]interface{}, 1+n, 2*n)
	if del {
		out = append(out, true)
		words = words[1:]
	}
	count := trieDrillTLNodes(words)
	for len(out) < 2*n {
		out = append(out, count)
	}
	return out
}

// trieDrillTLPrefixCountInput inserts n different words "w" + 4 letters, then
// asks countWordsStartingWith("w"), which every word matches, n - 1 times.
func trieDrillTLPrefixCountInput(n int) map[string]interface{} {
	ops := []string{"Trie"}
	vals := [][]string{{}}
	for i := 0; i < n; i++ {
		ops = append(ops, "insert")
		vals = append(vals, []string{"w" + string([]byte{byte('a' + i/17576%26), byte('a' + i/676%26), byte('a' + i/26%26), byte('a' + i%26)})})
	}
	for i := 0; i < n-1; i++ {
		ops = append(ops, "countWordsStartingWith")
		vals = append(vals, []string{"w"})
	}
	return map[string]interface{}{"operations": ops, "values": vals}
}

func trieDrillTLPrefixCountExpected(n int) []interface{} {
	out := make([]interface{}, 1+n, 2*n)
	for i := 0; i < n-1; i++ {
		out = append(out, n)
	}
	return out
}
