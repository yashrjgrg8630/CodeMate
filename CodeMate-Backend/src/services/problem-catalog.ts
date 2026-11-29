import type { DSATopic } from "../schemas/domain.js";

/**
 * Cross-platform practice catalog used to guarantee that every supported
 * coding platform is represented in a generated or saved preparation plan.
 *
 * Every entry is a real, well-known problem. `url` is only set for official
 * canonical problem pages; `resolveProblemLinks` still verifies each page
 * before the API exposes it as a direct link, and otherwise falls back to a
 * platform-scoped search link. Missing URLs are deliberately omitted instead
 * of guessed.
 */

export type SupportedCodingPlatform = Exclude<
  DSATopic["problems"][number]["platform"],
  "Other"
>;
export type CatalogDifficulty = "easy" | "medium" | "hard";

export interface CatalogProblem {
  title: string;
  platform: SupportedCodingPlatform;
  difficulty: CatalogDifficulty;
  pattern: string;
  practiceGoal: string;
  estimatedMinutes: number;
  keywords: string[];
  url?: string;
}

export const SUPPORTED_CODING_PLATFORMS: SupportedCodingPlatform[] = [
  "LeetCode",
  "GeeksforGeeks",
  "Codeforces",
  "HackerRank",
  "CodeChef",
  "AtCoder",
  "InterviewBit",
  "CSES Problem Set",
  "HackerEarth",
  "SPOJ",
  "NeetCode",
];

export const PLATFORM_PROBLEM_CATALOG: CatalogProblem[] = [
  // ---------------------------------------------------------------- LeetCode
  {
    title: "Two Sum",
    platform: "LeetCode",
    difficulty: "easy",
    pattern: "Hash Map",
    practiceGoal:
      "Return the two indices in one pass and explain why average lookup is O(1).",
    estimatedMinutes: 25,
    keywords: ["array", "hashing", "hash map", "two sum", "search"],
    url: "https://leetcode.com/problems/two-sum/",
  },
  {
    title: "Valid Parentheses",
    platform: "LeetCode",
    difficulty: "easy",
    pattern: "Stack",
    practiceGoal:
      "Match opening and closing brackets with a stack and handle early mismatches.",
    estimatedMinutes: 25,
    keywords: ["stack", "string", "parentheses", "parsing"],
    url: "https://leetcode.com/problems/valid-parentheses/",
  },
  {
    title: "Merge Intervals",
    platform: "LeetCode",
    difficulty: "medium",
    pattern: "Sorting",
    practiceGoal:
      "Sort by start time and merge overlapping ranges in a single sweep.",
    estimatedMinutes: 35,
    keywords: ["array", "sorting", "intervals", "greedy"],
    url: "https://leetcode.com/problems/merge-intervals/",
  },
  {
    title: "Coin Change",
    platform: "LeetCode",
    difficulty: "medium",
    pattern: "Dynamic Programming",
    practiceGoal:
      "Build the minimum-coin recurrence and check unreachable amounts.",
    estimatedMinutes: 40,
    keywords: ["dynamic programming", "dp", "array", "recursion"],
    url: "https://leetcode.com/problems/coin-change/",
  },
  {
    title: "Number of Islands",
    platform: "LeetCode",
    difficulty: "medium",
    pattern: "Graph Traversal",
    practiceGoal:
      "Flood-fill a grid with BFS or DFS and count connected components.",
    estimatedMinutes: 40,
    keywords: ["graph", "bfs", "dfs", "grid", "traversal"],
    url: "https://leetcode.com/problems/number-of-islands/",
  },
  {
    title: "Binary Search",
    platform: "LeetCode",
    difficulty: "easy",
    pattern: "Binary Search",
    practiceGoal:
      "Write the loop invariants for a lower-bound search and test empty inputs.",
    estimatedMinutes: 20,
    keywords: ["binary search", "searching", "array"],
    url: "https://leetcode.com/problems/binary-search/",
  },
  {
    title: "Longest Substring Without Repeating Characters",
    platform: "LeetCode",
    difficulty: "medium",
    pattern: "Sliding Window",
    practiceGoal:
      "Maintain a variable-size window with a last-seen index map.",
    estimatedMinutes: 35,
    keywords: ["sliding window", "string", "hashing", "two pointers"],
    url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
  },
  {
    title: "Climbing Stairs",
    platform: "LeetCode",
    difficulty: "easy",
    pattern: "Dynamic Programming",
    practiceGoal:
      "Derive the Fibonacci recurrence and reduce it to constant space.",
    estimatedMinutes: 20,
    keywords: ["dynamic programming", "dp", "recursion", "math"],
    url: "https://leetcode.com/problems/climbing-stairs/",
  },

  // ----------------------------------------------------------- GeeksforGeeks
  {
    title: "Kadane's Algorithm",
    platform: "GeeksforGeeks",
    difficulty: "medium",
    pattern: "Dynamic Programming",
    practiceGoal:
      "Track the best ending-here sum and prove why the local maximum is enough.",
    estimatedMinutes: 30,
    keywords: ["array", "dynamic programming", "dp", "subarray"],
    url: "https://www.geeksforgeeks.org/problems/kadanes-algorithm-1587115620/1",
  },
  {
    title: "Array Subset",
    platform: "GeeksforGeeks",
    difficulty: "easy",
    pattern: "Hashing",
    practiceGoal:
      "Compare a hash-set membership check with sorting and two pointers.",
    estimatedMinutes: 25,
    keywords: ["array", "hashing", "hash map", "searching"],
    url: "https://www.geeksforgeeks.org/problems/array-subset/0/",
  },
  {
    title: "Missing number in array",
    platform: "GeeksforGeeks",
    difficulty: "easy",
    pattern: "Bit Manipulation",
    practiceGoal:
      "Find the missing value with XOR or the sum formula and justify overflow.",
    estimatedMinutes: 20,
    keywords: ["array", "math", "bit manipulation", "hashing"],
    url: "https://www.geeksforgeeks.org/problems/missing-number-in-array1416/1",
  },
  {
    title: "Reverse a String",
    platform: "GeeksforGeeks",
    difficulty: "easy",
    pattern: "Two Pointers",
    practiceGoal:
      "Reverse in place with two pointers and analyse the linear time bound.",
    estimatedMinutes: 15,
    keywords: ["string", "two pointers", "array"],
  },

  // ------------------------------------------------------------- Codeforces
  {
    title: "Watermelon",
    platform: "Codeforces",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Reason about parity and check the smallest boundary values.",
    estimatedMinutes: 10,
    keywords: ["math", "implementation", "parity"],
    url: "https://codeforces.com/problemset/problem/4/A",
  },
  {
    title: "Theatre Square",
    platform: "Codeforces",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Use ceiling division and guard against integer overflow with 64-bit values.",
    estimatedMinutes: 15,
    keywords: ["math", "implementation", "geometry"],
    url: "https://codeforces.com/problemset/problem/1/A",
  },
  {
    title: "Next Round",
    platform: "Codeforces",
    difficulty: "easy",
    pattern: "Sorting",
    practiceGoal:
      "Count scores above a threshold and handle ties at the cutoff.",
    estimatedMinutes: 15,
    keywords: ["sorting", "implementation", "array"],
    url: "https://codeforces.com/problemset/problem/158/A",
  },
  {
    title: "Team",
    platform: "Codeforces",
    difficulty: "easy",
    pattern: "Greedy",
    practiceGoal:
      "Count rows where at least two members are confident.",
    estimatedMinutes: 10,
    keywords: ["greedy", "implementation", "counting"],
    url: "https://codeforces.com/problemset/problem/231/A",
  },
  {
    title: "Way Too Long Words",
    platform: "Codeforces",
    difficulty: "easy",
    pattern: "String",
    practiceGoal:
      "Abbreviate long words and keep short ones unchanged.",
    estimatedMinutes: 10,
    keywords: ["string", "implementation"],
    url: "https://codeforces.com/problemset/problem/71/A",
  },

  // -------------------------------------------------------------- HackerRank
  {
    title: "Solve Me First",
    platform: "HackerRank",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Read the input format correctly and return the sum of two integers.",
    estimatedMinutes: 10,
    keywords: ["math", "implementation", "input output"],
    url: "https://www.hackerrank.com/challenges/solve-me-first/problem",
  },
  {
    title: "Simple Array Sum",
    platform: "HackerRank",
    difficulty: "easy",
    pattern: "Array Traversal",
    practiceGoal:
      "Accumulate an array in one pass and state the O(n) bound.",
    estimatedMinutes: 10,
    keywords: ["array", "implementation", "traversal"],
    url: "https://www.hackerrank.com/challenges/simple-array-sum/problem",
  },
  {
    title: "A Very Big Sum",
    platform: "HackerRank",
    difficulty: "easy",
    pattern: "Array Traversal",
    practiceGoal:
      "Sum values beyond 32-bit range and choose a 64-bit accumulator.",
    estimatedMinutes: 10,
    keywords: ["array", "math", "traversal"],
    url: "https://www.hackerrank.com/challenges/a-very-big-sum/problem",
  },
  {
    title: "Arrays - DS",
    platform: "HackerRank",
    difficulty: "easy",
    pattern: "Array Traversal",
    practiceGoal:
      "Print an array in reverse and explain index boundaries.",
    estimatedMinutes: 10,
    keywords: ["array", "data structures", "traversal"],
    url: "https://www.hackerrank.com/challenges/arrays-ds/problem",
  },

  // ---------------------------------------------------------------- CodeChef
  {
    title: "START01",
    platform: "CodeChef",
    difficulty: "easy",
    pattern: "Implementation",
    practiceGoal:
      "Read one integer and echo it, confirming the exact I/O format.",
    estimatedMinutes: 10,
    keywords: ["implementation", "input output"],
    url: "https://www.codechef.com/problems/START01",
  },
  {
    title: "FLOW001",
    platform: "CodeChef",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Process several test cases and sum each pair efficiently.",
    estimatedMinutes: 10,
    keywords: ["math", "implementation", "input output"],
    url: "https://www.codechef.com/problems/FLOW001",
  },
  {
    title: "INTEST",
    platform: "CodeChef",
    difficulty: "easy",
    pattern: "Implementation",
    practiceGoal:
      "Use buffered input and count divisible values in a large stream.",
    estimatedMinutes: 15,
    keywords: ["implementation", "input output", "performance"],
    url: "https://www.codechef.com/problems/INTEST",
  },
  {
    title: "HS08TEST",
    platform: "CodeChef",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Apply a withdrawal fee with a balance check and fixed precision.",
    estimatedMinutes: 15,
    keywords: ["math", "implementation", "precision"],
    url: "https://www.codechef.com/problems/HS08TEST",
  },
  {
    title: "FLOW002",
    platform: "CodeChef",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Compute remainders across test cases with no floating point.",
    estimatedMinutes: 10,
    keywords: ["math", "implementation"],
    url: "https://www.codechef.com/problems/FLOW002",
  },

  // ----------------------------------------------------------------- AtCoder
  {
    title: "ABC372 A - delete .",
    platform: "AtCoder",
    difficulty: "easy",
    pattern: "Implementation",
    practiceGoal:
      "Filter characters from a string and preserve order.",
    estimatedMinutes: 10,
    keywords: ["string", "implementation", "filtering"],
    url: "https://atcoder.jp/contests/abc372/tasks/abc372_a",
  },
  {
    title: "ABC300 A - N-choice question",
    platform: "AtCoder",
    difficulty: "easy",
    pattern: "Implementation",
    practiceGoal:
      "Scan a list for a target value and return its 1-based index.",
    estimatedMinutes: 10,
    keywords: ["implementation", "searching", "array"],
    url: "https://atcoder.jp/contests/abc300/tasks/abc300_a",
  },
  {
    title: "ABC086 A - Product",
    platform: "AtCoder",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Test parity of a product without computing unnecessary values.",
    estimatedMinutes: 10,
    keywords: ["math", "implementation", "parity"],
    url: "https://atcoder.jp/contests/abc086/tasks/abc086_a",
  },
  {
    title: "ABC081 A - Placing Marbles",
    platform: "AtCoder",
    difficulty: "easy",
    pattern: "Counting",
    practiceGoal:
      "Count matching characters in a fixed-width string.",
    estimatedMinutes: 10,
    keywords: ["string", "counting", "implementation"],
    url: "https://atcoder.jp/contests/abc081/tasks/abc081_a",
  },

  // ------------------------------------------------------------ InterviewBit
  {
    title: "Two Sum",
    platform: "InterviewBit",
    difficulty: "medium",
    pattern: "Hashing",
    practiceGoal:
      "Return the required pair with a one-pass hash map and handle duplicates.",
    estimatedMinutes: 30,
    keywords: ["array", "hashing", "hash map", "two sum"],
    url: "https://www.interviewbit.com/problems/two-sum/",
  },
  {
    title: "Max Sum Contiguous Subarray",
    platform: "InterviewBit",
    difficulty: "medium",
    pattern: "Kadane's Algorithm",
    practiceGoal:
      "Apply Kadane's algorithm and explain behaviour with all-negative input.",
    estimatedMinutes: 30,
    keywords: ["array", "dynamic programming", "subarray"],
    url: "https://www.interviewbit.com/problems/max-sum-contiguous-subarray/",
  },
  {
    title: "Wave Array",
    platform: "InterviewBit",
    difficulty: "medium",
    pattern: "Sorting",
    practiceGoal:
      "Sort and swap adjacent pairs to form a wave in linear extra work.",
    estimatedMinutes: 25,
    keywords: ["array", "sorting", "greedy"],
  },
  {
    title: "Add One To Number",
    platform: "InterviewBit",
    difficulty: "medium",
    pattern: "Array",
    practiceGoal:
      "Handle carry propagation and leading zeros in a digit array.",
    estimatedMinutes: 25,
    keywords: ["array", "math", "implementation"],
  },

  // ---------------------------------------------------------- CSES Problem Set
  {
    title: "Weird Algorithm",
    platform: "CSES Problem Set",
    difficulty: "easy",
    pattern: "Simulation",
    practiceGoal:
      "Simulate the Collatz sequence and use a 64-bit integer.",
    estimatedMinutes: 15,
    keywords: ["math", "simulation", "implementation"],
    url: "https://cses.fi/problemset/task/1068",
  },
  {
    title: "Missing Number",
    platform: "CSES Problem Set",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Find a missing value from 1..n with a sum or XOR and guard overflow.",
    estimatedMinutes: 15,
    keywords: ["math", "bit manipulation", "array"],
    url: "https://cses.fi/problemset/task/1083",
  },
  {
    title: "Repetitions",
    platform: "CSES Problem Set",
    difficulty: "easy",
    pattern: "String",
    practiceGoal:
      "Track the longest run of identical characters in one pass.",
    estimatedMinutes: 15,
    keywords: ["string", "implementation", "two pointers"],
    url: "https://cses.fi/problemset/task/1069",
  },
  {
    title: "Distinct Numbers",
    platform: "CSES Problem Set",
    difficulty: "easy",
    pattern: "Sorting",
    practiceGoal:
      "Count unique values with sorting or a hash set and compare the costs.",
    estimatedMinutes: 20,
    keywords: ["sorting", "array", "hashing"],
    url: "https://cses.fi/problemset/task/1621",
  },
  {
    title: "Two Sets",
    platform: "CSES Problem Set",
    difficulty: "medium",
    pattern: "Constructive",
    practiceGoal:
      "Partition 1..n into equal-sum sets and handle impossible totals.",
    estimatedMinutes: 30,
    keywords: ["math", "constructive", "greedy"],
    url: "https://cses.fi/problemset/task/1092",
  },

  // -------------------------------------------------------------- HackerEarth
  {
    title: "Maximum Subarray Sum",
    platform: "HackerEarth",
    difficulty: "medium",
    pattern: "Kadane's Algorithm",
    practiceGoal:
      "Implement Kadane's algorithm and test all-negative arrays.",
    estimatedMinutes: 30,
    keywords: ["array", "dynamic programming", "subarray"],
    url: "https://www.hackerearth.com/practice/algorithms/dynamic-programming/maximum-subarray-sum/",
  },
  {
    title: "Linear Search",
    platform: "HackerEarth",
    difficulty: "easy",
    pattern: "Searching",
    practiceGoal:
      "Locate a value in an unsorted array and report its first index.",
    estimatedMinutes: 15,
    keywords: ["searching", "array", "traversal"],
  },
  {
    title: "Binary Search",
    platform: "HackerEarth",
    difficulty: "easy",
    pattern: "Binary Search",
    practiceGoal:
      "Search a sorted array with a lower-bound binary search.",
    estimatedMinutes: 20,
    keywords: ["binary search", "searching", "array"],
  },

  // -------------------------------------------------------------------- SPOJ
  {
    title: "Life, the Universe, and Everything",
    platform: "SPOJ",
    difficulty: "easy",
    pattern: "Implementation",
    practiceGoal:
      "Read until a sentinel value while keeping the I/O loop tight.",
    estimatedMinutes: 10,
    keywords: ["implementation", "input output"],
    url: "https://www.spoj.com/problems/TEST/",
  },
  {
    title: "Factorial",
    platform: "SPOJ",
    difficulty: "medium",
    pattern: "Math",
    practiceGoal:
      "Count trailing zeros via prime factors instead of computing the factorial.",
    estimatedMinutes: 20,
    keywords: ["math", "number theory", "factorial"],
    url: "https://www.spoj.com/problems/FCTRL",
  },
  {
    title: "Adding Reversed Numbers",
    platform: "SPOJ",
    difficulty: "easy",
    pattern: "Math",
    practiceGoal:
      "Reverse two integers, add them, and reverse the result without strings.",
    estimatedMinutes: 20,
    keywords: ["math", "implementation", "digits"],
    url: "https://www.spoj.com/problems/ADDREV",
  },
  {
    title: "Prime Generator",
    platform: "SPOJ",
    difficulty: "medium",
    pattern: "Number Theory",
    practiceGoal:
      "Generate primes in a range with a sieve and respect tight limits.",
    estimatedMinutes: 35,
    keywords: ["math", "prime", "number theory", "sieve"],
    url: "https://www.spoj.com/problems/PRIME1",
  },

  // ---------------------------------------------------------------- NeetCode
  {
    title: "Two Sum",
    platform: "NeetCode",
    difficulty: "easy",
    pattern: "Hash Map",
    practiceGoal:
      "Solve the pair-sum problem in one pass and state the space trade-off.",
    estimatedMinutes: 25,
    keywords: ["array", "hashing", "hash map", "two sum"],
    url: "https://neetcode.io/problems/two-sum",
  },
  {
    title: "Contains Duplicate",
    platform: "NeetCode",
    difficulty: "easy",
    pattern: "Hashing",
    practiceGoal:
      "Detect duplicates with a set and compare against sorting.",
    estimatedMinutes: 15,
    keywords: ["array", "hashing", "sorting"],
  },
  {
    title: "Valid Anagram",
    platform: "NeetCode",
    difficulty: "easy",
    pattern: "Hashing",
    practiceGoal:
      "Compare character counts and handle unequal lengths first.",
    estimatedMinutes: 20,
    keywords: ["string", "hashing", "sorting"],
  },
];

export function catalogProblemsFor(
  platform: SupportedCodingPlatform,
): CatalogProblem[] {
  return PLATFORM_PROBLEM_CATALOG.filter(
    (problem) => problem.platform === platform,
  );
}

/** Supported platforms (optionally limited to a preference list) with no problem. */
export function platformsWithoutProblems(
  problems: { platform: string }[],
  allowed: readonly SupportedCodingPlatform[] = SUPPORTED_CODING_PLATFORMS,
): SupportedCodingPlatform[] {
  const present = new Set(problems.map((problem) => problem.platform));
  const candidates = SUPPORTED_CODING_PLATFORMS.filter((platform) =>
    allowed.includes(platform),
  );
  return candidates.filter((platform) => !present.has(platform));
}

/** Higher means the problem's tags match the learning context more closely. */
export function catalogKeywordScore(
  problem: CatalogProblem,
  context: string,
): number {
  const text = context.toLowerCase();
  return problem.keywords.reduce(
    (score, keyword) => (text.includes(keyword) ? score + 1 : score),
    0,
  );
}

export function normalizeCatalogTitle(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}
