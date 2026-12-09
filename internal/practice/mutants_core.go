// Break it mutants: each is a copy of the reference solution with one
// realistic bug (see Mutant and docs/practice.md). Attached to problems by ID
// so the problem files stay untouched.
package practice

func init() {
	RegisterMutants("two-sum",
		Mutant{ID: "self-pair", Bug: "It stores each number before looking up its complement, so a number can pair with itself: [3,2,4] with target 6 returns [0,0].", Code: `def twoSum(nums, target):
    index_of = {}  # value -> index where we saw it
    for i, num in enumerate(nums):
        complement = target - num
        index_of[num] = i
        if complement in index_of:
            return [index_of[complement], i]
    return []`},
		Mutant{ID: "values-not-indices", Bug: "It returns the two values instead of their positions in the array.", Code: `def twoSum(nums, target):
    index_of = {}  # value -> index where we saw it
    for i, num in enumerate(nums):
        complement = target - num
        if complement in index_of:
            return [complement, num]
        index_of[num] = i
    return []`},
		Mutant{ID: "skips-first", Bug: "The loop starts at index 1, so the first element is never stored and can never be the partner of a later one.", Code: `def twoSum(nums, target):
    index_of = {}  # value -> index where we saw it
    for i in range(1, len(nums)):
        num = nums[i]
        complement = target - num
        if complement in index_of:
            return [index_of[complement], i]
        index_of[num] = i
    return []`},
	)
	RegisterMutants("first-missing-positive",
		Mutant{ID: "returns-n", Bug: "When every slot holds its own number it returns n instead of n + 1, so [1] gives 1 instead of 2.", Code: `def firstMissingPositive(nums):
    n = len(nums)
    for i in range(n):
        # Keep swapping nums[i] into its home slot nums[i] - 1
        while 1 <= nums[i] <= n and nums[nums[i] - 1] != nums[i]:
            home = nums[i] - 1
            nums[i], nums[home] = nums[home], nums[i]
    for i in range(n):
        if nums[i] != i + 1:
            return i + 1
    return n`},
		Mutant{ID: "returns-index", Bug: "It returns the index of the first misplaced slot instead of index + 1, so [3,4,-1,1] returns 1 instead of 2.", Code: `def firstMissingPositive(nums):
    n = len(nums)
    for i in range(n):
        # Keep swapping nums[i] into its home slot nums[i] - 1
        while 1 <= nums[i] <= n and nums[nums[i] - 1] != nums[i]:
            home = nums[i] - 1
            nums[i], nums[home] = nums[home], nums[i]
    for i in range(n):
        if nums[i] != i + 1:
            return i
    return n + 1`},
		Mutant{ID: "misses-last-slot", Bug: "The final scan stops one slot early, so a missing number that belongs in the last slot is skipped.", Code: `def firstMissingPositive(nums):
    n = len(nums)
    for i in range(n):
        # Keep swapping nums[i] into its home slot nums[i] - 1
        while 1 <= nums[i] <= n and nums[nums[i] - 1] != nums[i]:
            home = nums[i] - 1
            nums[i], nums[home] = nums[home], nums[i]
    for i in range(n - 1):
        if nums[i] != i + 1:
            return i + 1
    return n + 1`},
	)
	RegisterMutants("koko-eating-bananas",
		Mutant{ID: "floor-division", Bug: "Hours per pile use floor division, so a pile of 5 at speed 2 counts as 2 hours instead of 3.", Code: `def minEatingSpeed(piles, h):
    def hours_at(speed):
        return sum(pile // speed for pile in piles)

    lo, hi = 1, max(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        if hours_at(mid) <= h:
            hi = mid
        else:
            lo = mid + 1
    return lo`},
		Mutant{ID: "strict-hours", Bug: "It requires strictly fewer than h hours, but finishing in exactly h hours is allowed.", Code: `def minEatingSpeed(piles, h):
    def hours_at(speed):
        return sum((pile + speed - 1) // speed for pile in piles)

    lo, hi = 1, max(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        if hours_at(mid) < h:
            hi = mid
        else:
            lo = mid + 1
    return lo`},
		Mutant{ID: "hi-too-small", Bug: "The search range stops at max(piles) - 1, but when h equals the number of piles the answer is exactly max(piles).", Code: `def minEatingSpeed(piles, h):
    def hours_at(speed):
        return sum((pile + speed - 1) // speed for pile in piles)

    lo, hi = 1, max(piles) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if hours_at(mid) <= h:
            hi = mid
        else:
            lo = mid + 1
    return lo`},
	)
	RegisterMutants("jump-game-ii",
		Mutant{ID: "loops-to-end", Bug: "It loops over the last index too, so it counts a jump that is never made: [0] returns 1.", Code: `def jump(nums):
    jumps = 0
    current_end = 0  # last index reachable with 'jumps' jumps
    farthest = 0     # last index reachable with one more jump
    for i in range(len(nums)):
        farthest = max(farthest, i + nums[i])
        if i == current_end:
            jumps += 1   # this level is used up: jump to the next
            current_end = farthest
    return jumps`},
		Mutant{ID: "biggest-jump-first", Bug: "It always takes the full jump from the current index. On [2,3,1,1,4] that takes 3 jumps, but jumping to index 1 first needs only 2.", Code: `def jump(nums):
    jumps = 0
    i = 0
    while i < len(nums) - 1:
        i += max(nums[i], 1)
        jumps += 1
    return jumps`},
		Mutant{ID: "returns-early", Bug: "It returns as soon as the reach covers the last index, before counting the jump that gets there, so it is one short.", Code: `def jump(nums):
    jumps = 0
    current_end = 0  # last index reachable with 'jumps' jumps
    farthest = 0     # last index reachable with one more jump
    for i in range(len(nums) - 1):
        farthest = max(farthest, i + nums[i])
        if farthest >= len(nums) - 1:
            return jumps
        if i == current_end:
            jumps += 1   # this level is used up: jump to the next
            current_end = farthest
    return jumps`},
	)
	RegisterMutants("merge-intervals",
		Mutant{ID: "shrinks-block", Bug: "It sets the block's end to the new interval's end instead of the larger of the two, so [[1,4],[2,3]] becomes [[1,3]].", Code: `def merge(intervals):
    merged = []
    for start, end in sorted(intervals, key=lambda interval: interval[0]):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = end  # overlaps: extend
        else:
            merged.append([start, end])  # gap: start a new block
    return merged`},
		Mutant{ID: "strict-overlap", Bug: "It uses < for overlap, so intervals that only touch, like [1,4] and [4,5], stay separate.", Code: `def merge(intervals):
    merged = []
    for start, end in sorted(intervals, key=lambda interval: interval[0]):
        if merged and start < merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)  # overlaps: extend
        else:
            merged.append([start, end])  # gap: start a new block
    return merged`},
		Mutant{ID: "no-sort", Bug: "It never sorts, so intervals given out of order are not merged.", Code: `def merge(intervals):
    merged = []
    for start, end in intervals:
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)  # overlaps: extend
        else:
            merged.append([start, end])  # gap: start a new block
    return merged`},
		Mutant{ID: "single-interval", Bug: "A list with a single interval returns an empty list instead of that interval.", Code: `def merge(intervals):
    merged = []
    if len(intervals) == 1:
        return merged
    for start, end in sorted(intervals, key=lambda interval: interval[0]):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)  # overlaps: extend
        else:
            merged.append([start, end])  # gap: start a new block
    return merged`},
	)
	RegisterMutants("meeting-rooms-ii",
		Mutant{ID: "strict-reuse", Bug: "It uses < when checking whether a room is free, so back-to-back meetings [1,5] and [5,10] get two rooms.", Code: `import heapq

def minMeetingRooms(intervals):
    end_times = []  # min-heap: when each room in use becomes free
    for start, end in sorted(intervals, key=lambda meeting: meeting[0]):
        if end_times and end_times[0] < start:
            heapq.heappop(end_times)  # earliest room is free: reuse it
        heapq.heappush(end_times, end)
    return len(end_times)`},
		Mutant{ID: "no-sort", Bug: "It does not sort by start time, so meetings given out of order reuse rooms that are still busy.", Code: `import heapq

def minMeetingRooms(intervals):
    end_times = []  # min-heap: when each room in use becomes free
    for start, end in intervals:
        if end_times and end_times[0] <= start:
            heapq.heappop(end_times)  # earliest room is free: reuse it
        heapq.heappush(end_times, end)
    return len(end_times)`},
		Mutant{ID: "pushes-start", Bug: "It pushes the start time instead of the end time, so every room looks free as soon as it opens.", Code: `import heapq

def minMeetingRooms(intervals):
    end_times = []  # min-heap: when each room in use becomes free
    for start, end in sorted(intervals, key=lambda meeting: meeting[0]):
        if end_times and end_times[0] <= start:
            heapq.heappop(end_times)  # earliest room is free: reuse it
        heapq.heappush(end_times, start)
    return len(end_times)`},
	)
	RegisterMutants("longest-substring-without-repeating",
		Mutant{ID: "resets-window", Bug: "On a repeat it throws the whole window away instead of dropping characters up to the old copy, so 'dvdf' gives 2 instead of 3.", Code: `def lengthOfLongestSubstring(s):
    in_window = set()  # characters in s[left..right-1]
    left = 0
    best = 0
    for right in range(len(s)):
        if s[right] in in_window:
            in_window.clear()
            left = right
        in_window.add(s[right])
        best = max(best, right - left + 1)
    return best`},
		Mutant{ID: "length-off-by-one", Bug: "The window length is right - left instead of right - left + 1, one short.", Code: `def lengthOfLongestSubstring(s):
    in_window = set()  # characters in s[left..right-1]
    left = 0
    best = 0
    for right in range(len(s)):
        while s[right] in in_window:
            in_window.remove(s[left])
            left += 1
        in_window.add(s[right])
        best = max(best, right - left)
    return best`},
		Mutant{ID: "measures-before-shrink", Bug: "It records the window length before removing the repeat, so the window it measures still contains a duplicate.", Code: `def lengthOfLongestSubstring(s):
    in_window = set()  # characters in s[left..right-1]
    left = 0
    best = 0
    for right in range(len(s)):
        best = max(best, right - left + 1)
        while s[right] in in_window:
            in_window.remove(s[left])
            left += 1
        in_window.add(s[right])
    return best`},
	)
	RegisterMutants("longest-continuous-increasing-subsequence",
		Mutant{ID: "allows-equal", Bug: "It only restarts when the next number is smaller, so equal neighbours count as increasing: [2,2,2] returns 3.", Code: `def findLengthOfLCIS(nums):
    best = 1   # a single number is an increasing run
    start = 0  # left edge: where the current increasing run begins
    for right in range(1, len(nums)):
        if nums[right] < nums[right - 1]:
            start = right  # the run is broken: restart the window here
        best = max(best, right - start + 1)
    return best`},
		Mutant{ID: "best-starts-at-zero", Bug: "best starts at 0, so a one-element list returns 0 instead of 1.", Code: `def findLengthOfLCIS(nums):
    best = 0
    start = 0  # left edge: where the current increasing run begins
    for right in range(1, len(nums)):
        if nums[right] <= nums[right - 1]:
            start = right  # the run is broken: restart the window here
        best = max(best, right - start + 1)
    return best`},
		Mutant{ID: "records-only-on-break", Bug: "It records a run only when the run breaks, so the final run, which never breaks, is ignored: [1,2,3,4] returns 1.", Code: `def findLengthOfLCIS(nums):
    best = 1   # a single number is an increasing run
    start = 0  # left edge: where the current increasing run begins
    for right in range(1, len(nums)):
        if nums[right] <= nums[right - 1]:
            best = max(best, right - start)
            start = right
    return best`},
	)
	RegisterMutants("valid-parentheses",
		Mutant{ID: "counts-only", Bug: "It counts each bracket type instead of using a stack, so it accepts '([)]'.", Code: `def isValid(s):
    balance = {'(': 0, '[': 0, '{': 0}
    closer_to_opener = {')': '(', ']': '[', '}': '{'}
    for ch in s:
        if ch in closer_to_opener:
            balance[closer_to_opener[ch]] -= 1
            if balance[closer_to_opener[ch]] < 0:
                return False
        else:
            balance[ch] += 1
    return not any(balance.values())`},
		Mutant{ID: "ignores-leftovers", Bug: "It returns True after the loop without checking leftovers, so '((' is accepted.", Code: `def isValid(s):
    closer_to_opener = {')': '(', ']': '[', '}': '{'}
    stack = []  # openers still waiting for their closer
    for ch in s:
        if ch in closer_to_opener:
            # Pop what the new item resolves: it must close the latest opener
            if not stack or stack[-1] != closer_to_opener[ch]:
                return False
            stack.pop()
        else:
            # Push the new item: this opener now waits for its closer
            stack.append(ch)
    # Handle what is left: any opener still here was never closed
    return True`},
		Mutant{ID: "empty-stack-crash", Bug: "It reads the top of the stack before checking it is non-empty, so a string that starts with a closer, like ']', crashes.", Code: `def isValid(s):
    closer_to_opener = {')': '(', ']': '[', '}': '{'}
    stack = []  # openers still waiting for their closer
    for ch in s:
        if ch in closer_to_opener:
            # Pop what the new item resolves: it must close the latest opener
            if stack[-1] != closer_to_opener[ch]:
                return False
            stack.pop()
        else:
            # Push the new item: this opener now waits for its closer
            stack.append(ch)
    # Handle what is left: any opener still here was never closed
    return not stack`},
	)
	RegisterMutants("task-scheduler",
		Mutant{ID: "ignores-idle-limit", Bug: "It assumes the answer is always len(tasks), which is only true when no idle time is needed; tasks like AAA with n = 2 need idle intervals.", Code: `import heapq
from collections import Counter, deque


def leastInterval(tasks, n):
    ready = [-count for count in Counter(tasks).values()]  # max-heap of remaining counts
    heapq.heapify(ready)
    cooling = deque()                  # (last tick it must wait, -remaining)
    time = 0
    while ready or cooling:
        time += 1
        if ready:                      # run the most frequent ready task
            remaining = heapq.heappop(ready) + 1
            if remaining != 0:         # park it while it cools
                cooling.append((time + n, remaining))
        if cooling and cooling[0][0] == time:
            heapq.heappush(ready, cooling.popleft()[1])  # release a cooled task
    return len(tasks)`},
		Mutant{ID: "formula-without-max", Bug: "It uses the formula (most frequent count - 1) * (n + 1) + number of ties, without taking the larger of that and len(tasks), so many different tasks with a small n are undercounted.", Code: `import heapq
from collections import Counter, deque


def leastInterval(tasks, n):
    counts = list(Counter(tasks).values())
    top = max(counts)
    ties = counts.count(top)
    return (top - 1) * (n + 1) + ties`},
		Mutant{ID: "off-by-one-cooldown", Bug: "A cooled task becomes ready after n - 1 intervals instead of n, so same tasks run too close together and the total is too small.", Code: `import heapq
from collections import Counter, deque


def leastInterval(tasks, n):
    ready = [-count for count in Counter(tasks).values()]  # max-heap of remaining counts
    heapq.heapify(ready)
    cooling = deque()                  # (last tick it must wait, -remaining)
    time = 0
    while ready or cooling:
        time += 1
        if ready:                      # run the most frequent ready task
            remaining = heapq.heappop(ready) + 1
            if remaining != 0:         # park it while it cools
                cooling.append((time + n - 1, remaining))
        if cooling and cooling[0][0] == time:
            heapq.heappush(ready, cooling.popleft()[1])  # release a cooled task
    return time`},
	)
	RegisterMutants("binary-search",
		Mutant{ID: "strict-loop", Bug: "The loop condition is lo < hi, so the last remaining candidate is never checked: a one-element array or a target at the final position is missed.", Code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`},
		Mutant{ID: "hi-is-length", Bug: "hi starts at len(nums) instead of len(nums) - 1, so the search can read past the end and crash on a target larger than everything.", Code: `def search(nums, target):
    lo, hi = 0, len(nums)
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`},
		Mutant{ID: "not-found-zero", Bug: "It returns 0 instead of -1 when the target is not found.", Code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return 0`},
	)
	RegisterMutants("search-in-rotated-sorted-array",
		Mutant{ID: "strict-left-half", Bug: "It tests nums[lo] < nums[mid] to detect a sorted left half, but with two elements lo == mid and the left half is still sorted.", Code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] < nums[mid]:
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1`},
		Mutant{ID: "excludes-lo", Bug: "It tests nums[lo] < target, so a target sitting exactly at the left edge of the sorted half is skipped.", Code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:
            if nums[lo] < target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1`},
		Mutant{ID: "compares-wrong-end", Bug: "In the sorted right half it compares the target with nums[lo] instead of nums[hi], so targets in that half are discarded.", Code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:
            if nums[mid] < target <= nums[lo]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1`},
	)
	RegisterMutants("find-minimum-in-rotated-sorted-array",
		Mutant{ID: "compares-with-first", Bug: "It compares nums[mid] with the first element instead of the last, which breaks on an array that was not rotated at all: [1,2,3] returns 3.", Code: `def findMin(nums):
    last = nums[0]
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] <= last:
            hi = mid
        else:
            lo = mid + 1
    return nums[lo]`},
		Mutant{ID: "returns-index", Bug: "It returns the position of the minimum instead of the value.", Code: `def findMin(nums):
    last = nums[-1]
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] <= last:
            hi = mid
        else:
            lo = mid + 1
    return lo`},
		Mutant{ID: "hi-too-small", Bug: "It starts hi at len(nums) - 2, so a minimum sitting in the last position is never reached: [2,3,1] returns 2.", Code: `def findMin(nums):
    last = nums[-1]
    lo, hi = 0, max(len(nums) - 2, 0)
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] <= last:
            hi = mid
        else:
            lo = mid + 1
    return nums[lo]`},
	)
	RegisterMutants("house-robber",
		Mutant{ID: "greedy-skip", Bug: "It always takes the larger of two neighbours instead of comparing both plans, so [2,1,1,2] returns 3 instead of 4.", Code: `def rob(nums):
    n = len(nums)
    # State: best[i] = most money from the first i houses (nums[0..i-1])
    best = [0] * (n + 1)
    # Base cases: no houses -> 0; one house -> take it
    best[0] = 0
    best[1] = nums[0]
    # Evaluation order: left to right, so best[i-1] and best[i-2] are ready
    for i in range(2, n + 1):
        best[i] = best[i - 1] if nums[i - 1] <= nums[i - 2] else best[i - 2] + nums[i - 1]
        continue
        # Recurrence: the last house (nums[i-1]) is either skipped or robbed
        skip_it = best[i - 1]
        rob_it = best[i - 2] + nums[i - 1]
        best[i] = max(skip_it, rob_it)
    # Answer: all n houses considered
    return best[n]`},
		Mutant{ID: "forgets-skip", Bug: "It always robs the current house, ignoring the option to skip it, so a big early house followed by small ones is undercounted.", Code: `def rob(nums):
    n = len(nums)
    # State: best[i] = most money from the first i houses (nums[0..i-1])
    best = [0] * (n + 1)
    # Base cases: no houses -> 0; one house -> take it
    best[0] = 0
    best[1] = nums[0]
    # Evaluation order: left to right, so best[i-1] and best[i-2] are ready
    for i in range(2, n + 1):
        # Recurrence: the last house (nums[i-1]) is either skipped or robbed
        skip_it = best[i - 1]
        rob_it = best[i - 2] + nums[i - 1]
        best[i] = rob_it
    # Answer: all n houses considered
    return best[n]`},
		Mutant{ID: "wrong-base", Bug: "It sets best[1] to 0 for a single house, so [5] returns 0.", Code: `def rob(nums):
    n = len(nums)
    # State: best[i] = most money from the first i houses (nums[0..i-1])
    best = [0] * (n + 1)
    # Base cases: no houses -> 0; one house -> take it
    best[0] = 0
    best[1] = 0
    # Evaluation order: left to right, so best[i-1] and best[i-2] are ready
    for i in range(2, n + 1):
        # Recurrence: the last house (nums[i-1]) is either skipped or robbed
        skip_it = best[i - 1]
        rob_it = best[i - 2] + nums[i - 1]
        best[i] = max(skip_it, rob_it)
    # Answer: all n houses considered
    return best[n]`},
	)
	RegisterMutants("coin-change",
		Mutant{ID: "zero-for-impossible", Bug: "It returns 0 instead of -1 when the amount cannot be made.", Code: `def coinChange(coins, amount):
    INF = float("inf")
    # State: fewest[a] = fewest coins that add up to exactly a (INF = impossible)
    fewest = [INF] * (amount + 1)
    # Base case: zero coins make amount 0
    fewest[0] = 0
    # Evaluation order: smaller amounts first
    for a in range(1, amount + 1):
        # Recurrence: try every coin as the last coin used
        for coin in coins:
            if coin <= a and fewest[a - coin] + 1 < fewest[a]:
                fewest[a] = fewest[a - coin] + 1
    # Answer: fewest[amount], or -1 if it was never reached
    return fewest[amount] if fewest[amount] != INF else 0`},
		Mutant{ID: "skips-equal-coin", Bug: "It uses coin < a instead of coin <= a, so a coin that exactly equals the amount is never used.", Code: `def coinChange(coins, amount):
    INF = float("inf")
    # State: fewest[a] = fewest coins that add up to exactly a (INF = impossible)
    fewest = [INF] * (amount + 1)
    # Base case: zero coins make amount 0
    fewest[0] = 0
    # Evaluation order: smaller amounts first
    for a in range(1, amount + 1):
        # Recurrence: try every coin as the last coin used
        for coin in coins:
            if coin < a and fewest[a - coin] + 1 < fewest[a]:
                fewest[a] = fewest[a - coin] + 1
    # Answer: fewest[amount], or -1 if it was never reached
    return fewest[amount] if fewest[amount] != INF else -1`},
		Mutant{ID: "greedy-largest", Bug: "It takes the largest coin that fits each time instead of trying every coin, so coins [1,3,4] with amount 6 gives 3 instead of 2.", Code: `def coinChange(coins, amount):
    coins = sorted(coins, reverse=True)
    left, used = amount, 0
    for coin in coins:
        used += left // coin
        left %= coin
    return used if left == 0 else -1
    INF = float("inf")
    # State: fewest[a] = fewest coins that add up to exactly a (INF = impossible)
    fewest = [INF] * (amount + 1)
    # Base case: zero coins make amount 0
    fewest[0] = 0
    # Evaluation order: smaller amounts first
    for a in range(1, amount + 1):
        # Recurrence: try every coin as the last coin used
        for coin in coins:
            if coin <= a and fewest[a - coin] + 1 < fewest[a]:
                fewest[a] = fewest[a - coin] + 1
    # Answer: fewest[amount], or -1 if it was never reached
    return fewest[amount] if fewest[amount] != INF else -1`},
	)
	RegisterMutants("maximum-subarray",
		Mutant{ID: "best-starts-at-zero", Bug: "best starts at 0, so an all-negative array returns 0 instead of its largest element.", Code: `def maxSubArray(nums):
    best = 0
    current = 0     # best sum of a run ending at the previous index
    for num in nums:
        if current < 0:
            current = 0  # a negative prefix only hurts: drop it
        current += num
        best = max(best, current)
    return best`},
		Mutant{ID: "keeps-negative-prefix", Bug: "It never drops a negative running sum, so it returns the best prefix sum: [-2,1,3] gives 2 instead of 4.", Code: `def maxSubArray(nums):
    best = nums[0]  # a subarray can't be empty
    current = 0     # best sum of a run ending at the previous index
    for num in nums:
        current += num
        best = max(best, current)
    return best`},
		Mutant{ID: "drops-first", Bug: "It skips the first element, so a single-element array fails and a large first element is lost.", Code: `def maxSubArray(nums):
    best = nums[0]  # a subarray can't be empty
    current = 0     # best sum of a run ending at the previous index
    for num in nums[1:]:
        if current < 0:
            current = 0  # a negative prefix only hurts: drop it
        current += num
        best = max(best, current)
    return best`},
	)
	RegisterMutants("contains-duplicate",
		Mutant{ID: "adjacent-only", Bug: "It only compares neighbours in the original order, so duplicates that are not next to each other are missed.", Code: `def containsDuplicate(nums):
    for i in range(1, len(nums)):
        if nums[i] == nums[i - 1]:
            return True
    return False`},
		Mutant{ID: "adds-before-check", Bug: "It adds each number to the set before checking it, so every number finds itself and any non-empty list returns True.", Code: `def containsDuplicate(nums):
    seen = set()
    for num in nums:
        seen.add(num)
        if num in seen:
            return True
    return False`},
		Mutant{ID: "ignores-last", Bug: "It loops over nums[:-1], so a duplicate that only shows up at the last element is missed: [1,2,1] returns False.", Code: `def containsDuplicate(nums):
    seen = set()
    for num in nums[:-1]:
        if num in seen:
            return True
        seen.add(num)
    return False`},
	)
	RegisterMutants("valid-anagram",
		Mutant{ID: "no-length-check", Bug: "It skips the length check, so 'aab' and 'ab' are called anagrams: the leftover letter in s is never noticed.", Code: `def isAnagram(s, t):
    counts = {}
    for ch in s:
        counts[ch] = counts.get(ch, 0) + 1
    for ch in t:
        if counts.get(ch, 0) == 0:
            return False
        counts[ch] -= 1
    return True`},
		Mutant{ID: "set-compare", Bug: "It compares sets of letters instead of counts, so 'aab' and 'abb' are called anagrams.", Code: `def isAnagram(s, t):
    if len(s) != len(t):
        return False
    return set(s) == set(t)`},
		Mutant{ID: "no-decrement", Bug: "It never decrements the letter counts while reading t, so repeats of a letter in t are not limited: 'ab' and 'aa' are called anagrams.", Code: `def isAnagram(s, t):
    if len(s) != len(t):
        return False
    counts = {}
    for ch in s:
        counts[ch] = counts.get(ch, 0) + 1
    for ch in t:
        if counts.get(ch, 0) == 0:
            return False
    return True`},
	)
	RegisterMutants("product-of-array-except-self",
		Mutant{ID: "includes-self", Bug: "The prefix is multiplied before it is stored, so each answer includes the number itself.", Code: `def productExceptSelf(nums):
    n = len(nums)
    answer = [1] * n
    prefix = 1  # product of nums[0..i-1]
    for i in range(n):
        prefix *= nums[i]
        answer[i] = prefix
    suffix = 1  # product of nums[i+1..n-1]
    for i in range(n - 1, -1, -1):
        answer[i] *= suffix
        suffix *= nums[i]
    return answer`},
		Mutant{ID: "divides-by-self", Bug: "It divides the total product by each number, which crashes with a zero in the array.", Code: `def productExceptSelf(nums):
    total = 1
    for x in nums:
        total *= x
    return [total // x for x in nums]
    n = len(nums)
    answer = [1] * n
    prefix = 1  # product of nums[0..i-1]
    for i in range(n):
        answer[i] = prefix
        prefix *= nums[i]
    suffix = 1  # product of nums[i+1..n-1]
    for i in range(n - 1, -1, -1):
        answer[i] *= suffix
        suffix *= nums[i]
    return answer`},
		Mutant{ID: "suffix-skipped-last", Bug: "The suffix pass stops before index 0, so the first answer is missing its suffix product.", Code: `def productExceptSelf(nums):
    n = len(nums)
    answer = [1] * n
    prefix = 1  # product of nums[0..i-1]
    for i in range(n):
        answer[i] = prefix
        prefix *= nums[i]
    suffix = 1  # product of nums[i+1..n-1]
    for i in range(n - 1, 0, -1):
        answer[i] *= suffix
        suffix *= nums[i]
    return answer`},
	)
	RegisterMutants("insert-interval",
		Mutant{ID: "strict-merge", Bug: "It uses < when deciding whether the next interval overlaps, so an interval that only touches the new one is not merged.", Code: `def insert(intervals, newInterval):
    result = []
    new_start, new_end = newInterval
    i = 0
    n = len(intervals)
    while i < n and intervals[i][1] < new_start:
        result.append(intervals[i])  # ends before the new one starts
        i += 1
    while i < n and intervals[i][0] < new_end:
        new_start = min(new_start, intervals[i][0])  # overlaps: absorb it
        new_end = max(new_end, intervals[i][1])
        i += 1
    result.append([new_start, new_end])
    while i < n:
        result.append(intervals[i])  # starts after the new one ends
        i += 1
    return result`},
		Mutant{ID: "forgets-tail", Bug: "It drops the intervals that start after the new one ends.", Code: `def insert(intervals, newInterval):
    result = []
    new_start, new_end = newInterval
    i = 0
    n = len(intervals)
    while i < n and intervals[i][1] < new_start:
        result.append(intervals[i])  # ends before the new one starts
        i += 1
    while i < n and intervals[i][0] <= new_end:
        new_start = min(new_start, intervals[i][0])  # overlaps: absorb it
        new_end = max(new_end, intervals[i][1])
        i += 1
    result.append([new_start, new_end])
    return result`},
		Mutant{ID: "end-not-max", Bug: "It sets the merged end to the last absorbed interval's end instead of the maximum, so a long new interval that swallows a shorter one shrinks.", Code: `def insert(intervals, newInterval):
    result = []
    new_start, new_end = newInterval
    i = 0
    n = len(intervals)
    while i < n and intervals[i][1] < new_start:
        result.append(intervals[i])  # ends before the new one starts
        i += 1
    while i < n and intervals[i][0] <= new_end:
        new_start = min(new_start, intervals[i][0])  # overlaps: absorb it
        new_end = intervals[i][1]
        i += 1
    result.append([new_start, new_end])
    while i < n:
        result.append(intervals[i])  # starts after the new one ends
        i += 1
    return result`},
	)
	RegisterMutants("plus-one",
		Mutant{ID: "no-carry-digit", Bug: "When every digit is 9 it returns zeros without the leading 1, so [9,9] gives [0,0].", Code: `def plusOne(digits):
    for i in range(len(digits) - 1, -1, -1):
        if digits[i] < 9:
            digits[i] += 1
            return digits
        digits[i] = 0
    return digits`},
		Mutant{ID: "adds-to-first", Bug: "It adds one to the first digit instead of the last.", Code: `def plusOne(digits):
    for i in range(len(digits)):
        if digits[i] < 9:
            digits[i] += 1
            return digits
        digits[i] = 0
    return [1] + digits`},
		Mutant{ID: "stops-at-eight", Bug: "It carries when a digit is 8 instead of 9, so [1,8] becomes [2,0].", Code: `def plusOne(digits):
    for i in range(len(digits) - 1, -1, -1):
        if digits[i] < 8:
            digits[i] += 1
            return digits
        digits[i] = 0
    return [1] + digits`},
	)
	RegisterMutants("missing-number",
		Mutant{ID: "xor-without-n", Bug: "It starts the XOR at 0 instead of len(nums), so when the missing number is n the answer is wrong.", Code: `def missingNumber(nums):
    missing = 0
    for i, num in enumerate(nums):
        missing ^= i ^ num
    return missing`},
		Mutant{ID: "range-sum-off", Bug: "It sums 1..n-1 instead of 0..n, so it is off whenever the missing number is not the last one.", Code: `def missingNumber(nums):
    return sum(range(1, len(nums))) - sum(nums)`},
		Mutant{ID: "sums-to-n-minus-one", Bug: "It sums 0..n-1 instead of 0..n for the expected total, so the answer is off by n.", Code: `def missingNumber(nums):
    return sum(range(len(nums))) - sum(nums)`},
	)
	RegisterMutants("longest-consecutive-sequence",
		Mutant{ID: "skips-single-numbers", Bug: "It ignores runs of length one, so a list with no consecutive numbers, like [5] or [1,3], returns 0 instead of 1.", Code: `def longestConsecutive(nums):
    values = set(nums)
    longest = 0
    for start in values:
        if start - 1 in values:
            continue  # not the first number of its run
        end = start
        while end + 1 in values:
            end += 1
        if end > start:
            longest = max(longest, end - start + 1)
    return longest`},
		Mutant{ID: "off-by-one", Bug: "The run length is end - start instead of end - start + 1.", Code: `def longestConsecutive(nums):
    values = set(nums)
    longest = 0
    for start in values:
        if start - 1 in values:
            continue  # not the first number of its run
        end = start
        while end + 1 in values:
            end += 1
        longest = max(longest, end - start)
    return longest`},
		Mutant{ID: "sort-adjacent", Bug: "It sorts and counts adjacent pairs that differ by exactly 1 but resets on duplicates, so [1,2,2,3] gives 2 instead of 3.", Code: `def longestConsecutive(nums):
    if not nums:
        return 0
    ordered = sorted(nums)
    longest = run = 1
    for i in range(1, len(ordered)):
        if ordered[i] == ordered[i - 1] + 1:
            run += 1
        else:
            run = 1
        longest = max(longest, run)
    return longest`},
	)
	RegisterMutants("longest-substring-with-at-most-k-distinct-characters",
		Mutant{ID: "allows-k-plus-one", Bug: "It shrinks only when there are more than k + 1 distinct characters, so the window can hold one too many.", Code: `def lengthOfLongestSubstringKDistinct(s, k):
    count = {}  # character -> copies inside s[left..right]
    left = 0
    best = 0
    for right, ch in enumerate(s):
        count[ch] = count.get(ch, 0) + 1
        while len(count) > k + 1:
            gone = s[left]
            count[gone] -= 1
            if count[gone] == 0:
                del count[gone]  # no copies left: one fewer distinct character
            left += 1
        best = max(best, right - left + 1)
    return best`},
		Mutant{ID: "keeps-dead-key", Bug: "It forgets to delete a character whose count hits zero, so len(count) overstates the distinct characters and the window shrinks too much.", Code: `def lengthOfLongestSubstringKDistinct(s, k):
    count = {}  # character -> copies inside s[left..right]
    left = 0
    best = 0
    for right, ch in enumerate(s):
        count[ch] = count.get(ch, 0) + 1
        while len(count) > k:
            gone = s[left]
            count[gone] -= 1
            if count[gone] == 0:
                pass
            left += 1
        best = max(best, right - left + 1)
    return best`},
		Mutant{ID: "k-zero", Bug: "With k = 0 it still returns 1 instead of 0, because it measures the window before checking the limit.", Code: `def lengthOfLongestSubstringKDistinct(s, k):
    count = {}  # character -> copies inside s[left..right]
    left = 0
    best = 0
    for right, ch in enumerate(s):
        count[ch] = count.get(ch, 0) + 1
        if k == 0:
            return 1
        while len(count) > k:
            gone = s[left]
            count[gone] -= 1
            if count[gone] == 0:
                del count[gone]  # no copies left: one fewer distinct character
            left += 1
        best = max(best, right - left + 1)
    return best`},
	)
	RegisterMutants("jump-game",
		Mutant{ID: "strict-reach", Bug: "It uses i >= farthest, so reaching exactly the farthest index counts as stuck: [1,0] returns False.", Code: `def canJump(nums):
    farthest = 0  # furthest index reachable so far
    for i, jump in enumerate(nums):
        if i >= farthest and i > 0:
            return False  # i can't be reached, so nothing after it can
        farthest = max(farthest, i + jump)
    return True`},
		Mutant{ID: "checks-last-value", Bug: "It only looks at whether the first jump is non-zero, so a zero in the middle that blocks the way is missed.", Code: `def canJump(nums):
    return len(nums) == 1 or nums[0] > 0`},
		Mutant{ID: "forgets-reach", Bug: "It replaces the farthest reach instead of taking the max, so a short jump from a later index overwrites a longer earlier one.", Code: `def canJump(nums):
    farthest = 0  # furthest index reachable so far
    for i, jump in enumerate(nums):
        if i > farthest:
            return False  # i can't be reached, so nothing after it can
        farthest = i + jump
    return True`},
	)
	RegisterMutants("climbing-stairs",
		Mutant{ID: "wrong-base", Bug: "ways[1] is set to 2, so every answer from n = 1 up is wrong.", Code: `def climbStairs(n):
    # State: ways[i] = number of move sequences that end on step i
    ways = [0] * (n + 1)
    # Base cases: one way to be on the ground (do nothing), one way to reach step 1
    ways[0] = 1
    ways[1] = 2
    # Evaluation order: low steps first, so ways[i-1] and ways[i-2] are ready
    for i in range(2, n + 1):
        # Recurrence: the last move onto step i was a 1-step or a 2-step
        ways[i] = ways[i - 1] + ways[i - 2]
    # Answer: the entry for the top step
    return ways[n]`},
		Mutant{ID: "off-by-one-answer", Bug: "It returns ways[n - 1], one step short.", Code: `def climbStairs(n):
    # State: ways[i] = number of move sequences that end on step i
    ways = [0] * (n + 1)
    # Base cases: one way to be on the ground (do nothing), one way to reach step 1
    ways[0] = 1
    ways[1] = 1
    # Evaluation order: low steps first, so ways[i-1] and ways[i-2] are ready
    for i in range(2, n + 1):
        # Recurrence: the last move onto step i was a 1-step or a 2-step
        ways[i] = ways[i - 1] + ways[i - 2]
    # Answer: the entry for the top step
    return ways[n - 1]`},
		Mutant{ID: "zero-ways-to-start", Bug: "ways[0] is 0 instead of 1, so every count that builds on the ground state is too small: n = 2 returns 1.", Code: `def climbStairs(n):
    # State: ways[i] = number of move sequences that end on step i
    ways = [0] * (n + 1)
    # Base cases: one way to be on the ground (do nothing), one way to reach step 1
    ways[0] = 0
    ways[1] = 1
    # Evaluation order: low steps first, so ways[i-1] and ways[i-2] are ready
    for i in range(2, n + 1):
        # Recurrence: the last move onto step i was a 1-step or a 2-step
        ways[i] = ways[i - 1] + ways[i - 2]
    # Answer: the entry for the top step
    return ways[n]`},
	)
	RegisterMutants("meeting-rooms",
		Mutant{ID: "allows-overlap-by-equal", Bug: "It uses <= so meetings that merely touch, like [1,5] and [5,10], are called a conflict.", Code: `def canAttendMeetings(intervals):
    meetings = sorted(intervals, key=lambda meeting: meeting[0])
    for i in range(1, len(meetings)):
        if meetings[i][0] <= meetings[i - 1][1]:
            return False  # starts before the previous meeting ends
    return True`},
		Mutant{ID: "no-sort", Bug: "It never sorts, so a conflict between meetings that are not neighbours in the input is missed.", Code: `def canAttendMeetings(intervals):
    meetings = intervals
    for i in range(1, len(meetings)):
        if meetings[i][0] < meetings[i - 1][1]:
            return False  # starts before the previous meeting ends
    return True`},
		Mutant{ID: "skips-last-pair", Bug: "It never compares the last two meetings, so a conflict at the end of the day is missed.", Code: `def canAttendMeetings(intervals):
    meetings = sorted(intervals, key=lambda meeting: meeting[0])
    for i in range(1, len(meetings) - 1):
        if meetings[i][0] < meetings[i - 1][1]:
            return False  # starts before the previous meeting ends
    return True`},
	)
	RegisterMutants("non-overlapping-intervals",
		Mutant{ID: "sort-by-start", Bug: "It sorts by start time instead of end time, so one long early interval blocks many short ones.", Code: `def eraseOverlapIntervals(intervals):
    kept = 0
    current_end = float('-inf')  # end of the last interval kept
    for start, end in sorted(intervals, key=lambda interval: interval[0]):
        if start >= current_end:
            kept += 1  # compatible with everything kept: keep it
            current_end = end
    return len(intervals) - kept`},
		Mutant{ID: "strict-compat", Bug: "It uses start > current_end, so intervals that only touch, like [1,2] and [2,3], count as overlapping.", Code: `def eraseOverlapIntervals(intervals):
    kept = 0
    current_end = float('-inf')  # end of the last interval kept
    for start, end in sorted(intervals, key=lambda interval: interval[1]):
        if start > current_end:
            kept += 1  # compatible with everything kept: keep it
            current_end = end
    return len(intervals) - kept`},
		Mutant{ID: "counts-kept", Bug: "It returns how many intervals it kept instead of how many it removed.", Code: `def eraseOverlapIntervals(intervals):
    kept = 0
    current_end = float('-inf')  # end of the last interval kept
    for start, end in sorted(intervals, key=lambda interval: interval[1]):
        if start >= current_end:
            kept += 1  # compatible with everything kept: keep it
            current_end = end
    return kept`},
	)
}
