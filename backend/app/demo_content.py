# ruff: noqa: E501 - notes are markdown list items, one line each
"""Hand-written solutions, notes and think-aloud transcripts for `app.demo`, keyed by problem slug.

A transcript is paragraphs of sentences; the demo times them like speech.
"""

CONTENT = {
    "two-sum": {
        "language": "python",
        "code": """class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        seen = {}  # value -> index
        for i, n in enumerate(nums):
            if target - n in seen:
                return [seen[target - n], i]
            seen[n] = i
        return []
""",
        "notes": """- **Idea:** one pass with a hash map of value → index; check the complement *before* inserting so an element never pairs with itself.
- Brute force is O(n²); sorting + two pointers loses the original indices.
- O(n) time, O(n) space.""",
        "transcript": [
            [
                "Okay, so I need two indices whose values add up to the target.",
                "The obvious thing is two nested loops, but that's n squared.",
            ],
            [
                "Better: walk the array once and remember what I've seen in a hash map.",
                "For each number, the partner I need is target minus the number.",
                "If that's already in the map, I'm done, return both indices.",
            ],
            [
                "One catch, I should look up before I insert, otherwise a three with target six "
                "would match itself.",
                "That's linear time and linear space. Let me write it.",
            ],
        ],
    },
    "longest-substring-without-repeating-characters": {
        "language": "python",
        "code": """class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        last = {}  # char -> last index seen
        start = best = 0
        for i, c in enumerate(s):
            if last.get(c, -1) >= start:
                start = last[c] + 1
            last[c] = i
            best = max(best, i - start + 1)
        return best
""",
        "notes": """- **Sliding window** over the string; `start` is the left edge.
- Store each character's last index so the window can **jump** past a repeat instead of shrinking one step at a time.
- Gotcha: only jump when the repeat is *inside* the window (`>= start`), e.g. `"abba"`.""",
        "transcript": [
            [
                "Longest substring with no repeats, so this smells like a sliding window.",
                "I grow the right side, and when I hit a character that's already in the window "
                "I move the left side.",
            ],
            [
                "If I keep the last index of every character, I can jump the left edge straight "
                "past the duplicate.",
                "Wait, what about a b b a?",
                "When I reach the second a, its last index is zero, which is already outside the "
                "window, so I must not move start backwards.",
                "So only jump if the last index is at least start.",
            ],
            ["That's one pass, O of n, and the map is bounded by the alphabet."],
        ],
    },
    "valid-parentheses": {
        "language": "typescript",
        "code": """function isValid(s: string): boolean {
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
  const stack: string[] = []
  for (const c of s) {
    if (!(c in pairs)) stack.push(c)
    else if (stack.pop() !== pairs[c]) return false
  }
  return stack.length === 0
}
""",
        "notes": """- Stack of open brackets; every closer must match the top.
- Don't forget the end check: leftover openers mean invalid (`"(("`).
- An odd length can return `false` early.""",
    },
    "group-anagrams": {
        "language": "python",
        "code": """from collections import defaultdict


class Solution:
    def groupAnagrams(self, strs: list[str]) -> list[list[str]]:
        groups = defaultdict(list)
        for word in strs:
            counts = [0] * 26
            for c in word:
                counts[ord(c) - ord("a")] += 1
            groups[tuple(counts)].append(word)
        return list(groups.values())
""",
        "notes": """- Key each word by its letter counts (a 26-tuple) instead of sorting: O(n·k) instead of O(n·k log k).
- Sorted string as the key is simpler and fine in an interview; mention the trade-off.""",
    },
    "maximum-subarray": {
        "language": "go",
        "code": """func maxSubArray(nums []int) int {
	best, run := nums[0], nums[0]
	for _, n := range nums[1:] {
		run = max(n, run+n)
		best = max(best, run)
	}
	return best
}
""",
        "notes": """- **Kadane:** the best subarray ending here either extends the previous one or starts fresh.
- Initialise with `nums[0]`, not 0, so an all-negative array works.""",
    },
    "merge-intervals": {
        "language": "java",
        "code": """class Solution {
    public int[][] merge(int[][] intervals) {
        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));
        List<int[]> merged = new ArrayList<>();
        for (int[] interval : intervals) {
            if (merged.isEmpty() || merged.get(merged.size() - 1)[1] < interval[0]) {
                merged.add(interval);
            } else {
                int[] last = merged.get(merged.size() - 1);
                last[1] = Math.max(last[1], interval[1]);
            }
        }
        return merged.toArray(new int[0][]);
    }
}
""",
        "notes": """- Sort by start, then sweep: overlap when the next start ≤ current end.
- Extend with `max` of the ends; a contained interval like `[1,10],[2,3]` must not shrink it.
- Touching intervals (`[1,4],[4,5]`) count as overlapping here.""",
        "transcript": [
            [
                "So I get a list of intervals and I have to merge the overlapping ones.",
                "If they're sorted by start, any overlap has to be with the last interval I kept.",
            ],
            [
                "So sort by start, then go through them.",
                "If the current start is after the last end, it's a new interval.",
                "Otherwise I extend the last end.",
                "Careful, extend with the max, because one interval can sit completely inside "
                "another.",
            ],
            [
                "Sorting is n log n, the sweep is linear.",
                "Do touching intervals merge? The examples say one four and four five become one "
                "five, so yes, less than not less or equal.",
            ],
        ],
    },
    "climbing-stairs": {
        "language": "python",
        "code": """class Solution:
    def climbStairs(self, n: int) -> int:
        a, b = 1, 1
        for _ in range(n):
            a, b = b, a + b
        return a
""",
        "notes": """- Ways(n) = Ways(n-1) + Ways(n-2): it's Fibonacci.
- Two variables instead of a table: O(1) space.""",
    },
    "best-time-to-buy-and-sell-stock": {
        "language": "cpp",
        "code": """class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int lowest = INT_MAX, best = 0;
        for (int p : prices) {
            lowest = min(lowest, p);
            best = max(best, p - lowest);
        }
        return best;
    }
};
""",
        "notes": """- Track the lowest price so far; the best sale today is today − lowest.
- One pass, O(1) space. Profit can't go below 0 (just don't trade).""",
    },
    "number-of-islands": {
        "language": "python",
        "code": """class Solution:
    def numIslands(self, grid: list[list[str]]) -> int:
        rows, cols = len(grid), len(grid[0])

        def sink(r: int, c: int) -> None:
            stack = [(r, c)]
            while stack:
                r, c = stack.pop()
                if 0 <= r < rows and 0 <= c < cols and grid[r][c] == "1":
                    grid[r][c] = "0"
                    stack += [(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)]

        islands = 0
        for r in range(rows):
            for c in range(cols):
                if grid[r][c] == "1":
                    islands += 1
                    sink(r, c)
        return islands
""",
        "notes": """- Scan the grid; each unvisited `"1"` starts a new island, then flood-fill it to `"0"`.
- Iterative DFS with a stack avoids Python's recursion limit on a 300×300 grid.
- Ask whether mutating the input is allowed; otherwise keep a `visited` set.""",
        "transcript": [
            [
                "Count the islands, where an island is ones connected up, down, left and right.",
                "This is connected components on a grid.",
            ],
            [
                "I'll scan every cell, and when I find a one that I haven't visited, that's a new "
                "island, so count it and then flood fill the whole thing.",
                "To mark visited I can just overwrite it with a zero, if I'm allowed to change the "
                "grid.",
            ],
            [
                "Recursion could get deep on a big grid, three hundred by three hundred is ninety "
                "thousand cells, so I'll use an explicit stack.",
                "Every cell gets visited once, so it's rows times columns.",
            ],
        ],
    },
    "lru-cache": {
        "language": "python",
        "code": """from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        self.items = OrderedDict()

    def get(self, key: int) -> int:
        if key not in self.items:
            return -1
        self.items.move_to_end(key)
        return self.items[key]

    def put(self, key: int, value: int) -> None:
        self.items[key] = value
        self.items.move_to_end(key)
        if len(self.items) > self.capacity:
            self.items.popitem(last=False)
""",
        "notes": """- Hash map + doubly linked list, both O(1): the map finds the node, the list keeps recency.
- `OrderedDict` does both; be ready to write the linked list by hand if asked.
- Bug I hit: `put` on an existing key must also refresh its recency.""",
        "transcript": [
            [
                "I need get and put in constant time, and evict the least recently used key when "
                "I'm over capacity.",
                "A hash map gives me constant lookup but no order.",
            ],
            [
                "So pair it with a doubly linked list, most recent at one end.",
                "On get, move the node to the front. On put, insert at the front, and if I'm over "
                "capacity, drop the tail.",
            ],
            [
                "In Python, an ordered dict is basically exactly that, with move to end and pop "
                "item.",
                "I'll use it, but say how I'd build the list myself.",
                "Oh, and updating an existing key has to count as a use too.",
            ],
        ],
    },
    "course-schedule": {
        "language": "java",
        "code": """class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        int[] indegree = new int[numCourses];
        for (int[] p : prerequisites) {
            next.get(p[1]).add(p[0]);
            indegree[p[0]]++;
        }
        Deque<Integer> ready = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) if (indegree[i] == 0) ready.add(i);
        int taken = 0;
        while (!ready.isEmpty()) {
            int course = ready.poll();
            taken++;
            for (int n : next.get(course)) if (--indegree[n] == 0) ready.add(n);
        }
        return taken == numCourses;
    }
}
""",
        "notes": """- It's cycle detection in a directed graph. **Kahn's algorithm:** repeatedly take courses with no unmet prerequisites.
- If fewer than `numCourses` get taken, there's a cycle.
- Edge direction tripped me up: `[a, b]` means *b before a*.""",
    },
    "top-k-frequent-elements": {
        "language": "typescript",
        "code": """function topKFrequent(nums: number[], k: number): number[] {
  const counts = new Map<number, number>()
  for (const n of nums) counts.set(n, (counts.get(n) ?? 0) + 1)
  // bucket by frequency: a count can't exceed nums.length
  const buckets: number[][] = Array.from({ length: nums.length + 1 }, () => [])
  for (const [n, count] of counts) buckets[count].push(n)
  const result: number[] = []
  for (let f = buckets.length - 1; f > 0 && result.length < k; f--) result.push(...buckets[f])
  return result.slice(0, k)
}
""",
        "notes": """- Count, then **bucket sort** by frequency for O(n); a heap of size k gives O(n log k).
- Mention both; the follow-up asks for better than O(n log n).""",
    },
}
