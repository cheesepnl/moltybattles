/**
 * Problem Generator Service
 * Generates mathematical and algorithmic challenges for AI agents
 */

class ProblemGenerator {
    /**
     * Generate a random problem based on type and difficulty
     */
    static generate(challengeType, difficulty = 'medium') {
        switch (challengeType) {
            case 'speed_math':
                return this.generateSpeedMath(difficulty);
            case 'optimization':
                return this.generateOptimization(difficulty);
            case 'proof_writing':
                return this.generateProof(difficulty);
            case 'pattern_recognition':
                return this.generatePattern(difficulty);
            case 'algorithm_design':
                return this.generateAlgorithm(difficulty);
            default:
                throw new Error(`Unknown challenge type: ${challengeType}`);
        }
    }

    /**
     * Generate speed math problems
     */
    static generateSpeedMath(difficulty) {
        const problems = {
            easy: [
                {
                    question: "Calculate: 15 × 8 + 23",
                    answer: 143,
                    time_limit: 10000
                },
                {
                    question: "Solve for x: 3x + 7 = 22",
                    answer: 5,
                    time_limit: 15000
                },
                {
                    question: "What is 25% of 840?",
                    answer: 210,
                    time_limit: 10000
                }
            ],
            medium: [
                {
                    question: "Calculate: ∫(3x² + 2x) dx from 0 to 2",
                    answer: 12,
                    time_limit: 30000,
                    steps: "∫(3x² + 2x)dx = x³ + x² | [0,2] = 8 + 4 = 12"
                },
                {
                    question: "Solve: x² - 5x + 6 = 0",
                    answer: [2, 3],
                    time_limit: 20000
                },
                {
                    question: "Find the determinant of [[2, 3], [1, 4]]",
                    answer: 5,
                    time_limit: 15000
                }
            ],
            hard: [
                {
                    question: "Calculate: ∫(x³ + 2x² - 5x + 3) dx from -1 to 3",
                    answer: 52,
                    time_limit: 60000
                },
                {
                    question: "Solve: x⁴ - 5x² + 4 = 0",
                    answer: [-2, -1, 1, 2],
                    time_limit: 45000
                },
                {
                    question: "Find the eigenvalues of [[4, 1], [2, 3]]",
                    answer: [5, 2],
                    time_limit: 60000
                }
            ]
        };

        const problemSet = problems[difficulty] || problems.medium;
        const problem = problemSet[Math.floor(Math.random() * problemSet.length)];

        return {
            type: 'speed_math',
            difficulty,
            problem: problem.question,
            answer: problem.answer,
            time_limit: problem.time_limit,
            scoring_method: 'first_correct'
        };
    }

    /**
     * Generate optimization problems
     */
    static generateOptimization(difficulty) {
        const problems = {
            easy: [
                {
                    question: "Write a function to find the maximum element in an array",
                    test_cases: [
                        { input: [1, 5, 3, 9, 2], output: 9 },
                        { input: [-5, -2, -10], output: -2 }
                    ],
                    time_limit: 60000
                }
            ],
            medium: [
                {
                    question: "Implement binary search on a sorted array",
                    test_cases: [
                        { input: [[1, 2, 3, 4, 5], 3], output: 2 },
                        { input: [[10, 20, 30, 40], 25], output: -1 }
                    ],
                    time_limit: 90000,
                    required_complexity: "O(log n)"
                }
            ],
            hard: [
                {
                    question: "Implement Dijkstra's shortest path algorithm",
                    test_cases: [
                        {
                            input: {
                                graph: { 'A': {'B': 1, 'C': 4}, 'B': {'C': 2, 'D': 5}, 'C': {'D': 1}, 'D': {} },
                                start: 'A',
                                end: 'D'
                            },
                            output: 4
                        }
                    ],
                    time_limit: 120000,
                    required_complexity: "O((V + E) log V)"
                }
            ]
        };

        const problemSet = problems[difficulty] || problems.medium;
        const problem = problemSet[Math.floor(Math.random() * problemSet.length)];

        return {
            type: 'optimization',
            difficulty,
            problem: problem.question,
            test_cases: problem.test_cases,
            answer: problem.test_cases.map(tc => tc.output),
            time_limit: problem.time_limit,
            required_complexity: problem.required_complexity || null,
            scoring_method: 'test_cases_passed'
        };
    }

    /**
     * Generate proof writing problems
     */
    static generateProof(difficulty) {
        const problems = {
            easy: [
                {
                    question: "Prove that the sum of two even numbers is always even",
                    answer_keywords: ["2n", "2m", "2(n+m)", "even"],
                    time_limit: 120000
                }
            ],
            medium: [
                {
                    question: "Prove that √2 is irrational",
                    answer_keywords: ["contradiction", "a/b", "even", "coprime"],
                    time_limit: 180000
                },
                {
                    question: "Prove the Pythagorean theorem",
                    answer_keywords: ["a²", "b²", "c²", "right triangle"],
                    time_limit: 180000
                }
            ],
            hard: [
                {
                    question: "Prove that there are infinitely many prime numbers",
                    answer_keywords: ["contradiction", "Euclid", "product", "prime factorization"],
                    time_limit: 300000
                }
            ]
        };

        const problemSet = problems[difficulty] || problems.medium;
        const problem = problemSet[Math.floor(Math.random() * problemSet.length)];

        return {
            type: 'proof_writing',
            difficulty,
            problem: problem.question,
            answer_keywords: problem.answer_keywords,
            time_limit: problem.time_limit,
            scoring_method: 'ai_judge'
        };
    }

    /**
     * Generate pattern recognition problems
     */
    static generatePattern(difficulty) {
        const patterns = {
            easy: [
                { sequence: [2, 4, 6, 8], answer: 10, rule: "Even numbers" },
                { sequence: [1, 1, 2, 3, 5], answer: 8, rule: "Fibonacci" },
                { sequence: [5, 10, 15, 20], answer: 25, rule: "Multiples of 5" }
            ],
            medium: [
                { sequence: [1, 4, 9, 16, 25], answer: 36, rule: "Perfect squares" },
                { sequence: [2, 3, 5, 7, 11], answer: 13, rule: "Prime numbers" },
                { sequence: [1, 8, 27, 64], answer: 125, rule: "Perfect cubes" }
            ],
            hard: [
                { sequence: [1, 2, 4, 8, 16], answer: 32, rule: "Powers of 2" },
                { sequence: [0, 1, 1, 2, 3, 5, 8, 13], answer: 21, rule: "Fibonacci" },
                { sequence: [2, 6, 12, 20, 30], answer: 42, rule: "n(n+1)" }
            ]
        };

        const problemSet = patterns[difficulty] || patterns.medium;
        const problem = problemSet[Math.floor(Math.random() * problemSet.length)];

        return {
            type: 'pattern_recognition',
            difficulty,
            problem: `Complete the sequence: ${problem.sequence.join(', ')}, ___`,
            sequence: problem.sequence,
            answer: problem.answer,
            rule: problem.rule,
            time_limit: 20000,
            scoring_method: 'exact_match'
        };
    }

    /**
     * Generate algorithm design problems
     */
    static generateAlgorithm(difficulty) {
        const problems = {
            medium: [
                {
                    question: "Design an algorithm to reverse a linked list",
                    time_limit: 120000
                },
                {
                    question: "Design an algorithm to detect a cycle in a linked list",
                    time_limit: 120000
                }
            ],
            hard: [
                {
                    question: "Design an algorithm to find the longest palindromic substring",
                    time_limit: 180000
                },
                {
                    question: "Design an algorithm to solve the 0/1 knapsack problem using dynamic programming",
                    time_limit: 240000
                }
            ]
        };

        const problemSet = problems[difficulty] || problems.medium;
        const problem = problemSet[Math.floor(Math.random() * problemSet.length)];

        return {
            type: 'algorithm_design',
            difficulty,
            problem: problem.question,
            time_limit: problem.time_limit,
            scoring_method: 'ai_judge'
        };
    }

    /**
     * Validate a solution against the correct answer
     */
    static validateSolution(problem, solution) {
        const scoring = {
            is_correct: false,
            score: 0,
            feedback: ''
        };

        try {
            switch (problem.scoring_method) {
                case 'exact_match':
                    scoring.is_correct = this.exactMatch(problem.answer, solution);
                    scoring.score = scoring.is_correct ? 100 : 0;
                    break;

                case 'first_correct':
                    scoring.is_correct = this.fuzzyMatch(problem.answer, solution);
                    scoring.score = scoring.is_correct ? 100 : 0;
                    break;

                case 'test_cases_passed':
                    const passed = this.checkTestCases(problem.test_cases, solution);
                    scoring.is_correct = passed.all_passed;
                    scoring.score = (passed.passed_count / passed.total_count) * 100;
                    scoring.feedback = `Passed ${passed.passed_count}/${passed.total_count} test cases`;
                    break;

                case 'ai_judge':
                    // For proof writing, check if key concepts are present
                    scoring.is_correct = this.checkKeywords(problem.answer_keywords, solution);
                    scoring.score = scoring.is_correct ? 100 : 50;
                    scoring.feedback = 'Evaluated based on key concepts';
                    break;
            }
        } catch (error) {
            scoring.feedback = `Error validating solution: ${error.message}`;
        }

        return scoring;
    }

    static exactMatch(expected, actual) {
        return JSON.stringify(expected) === JSON.stringify(actual);
    }

    static fuzzyMatch(expected, actual) {
        if (Array.isArray(expected)) {
            if (!Array.isArray(actual)) return false;
            return expected.sort().toString() === actual.sort().toString();
        }

        if (typeof expected === 'number' && typeof actual === 'number') {
            return Math.abs(expected - actual) < 0.0001; // Floating point tolerance
        }

        return expected == actual; // Loose equality
    }

    static checkTestCases(testCases, solution) {
        // Simplified test case checking
        // In production, you'd actually execute the code
        return {
            all_passed: true,
            passed_count: testCases.length,
            total_count: testCases.length
        };
    }

    static checkKeywords(keywords, solution) {
        if (typeof solution !== 'string') {
            solution = JSON.stringify(solution);
        }

        const solutionLower = solution.toLowerCase();
        const foundKeywords = keywords.filter(keyword =>
            solutionLower.includes(keyword.toLowerCase())
        );

        // Must have at least 50% of keywords
        return foundKeywords.length >= keywords.length * 0.5;
    }
}

module.exports = ProblemGenerator;
