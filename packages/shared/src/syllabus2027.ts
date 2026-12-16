import { PaperCode, SubjectCode, SyllabusStatus, Track } from './schemas.js';

export interface SubjectMeta {
  code: SubjectCode;
  name: string;
  shortName: string;
  track: Track;
  paperTags: PaperCode[];
  csMappedMarks: number;
  daMappedMarks: number;
  sequentialOrder: number | null;
  is2027Revised: boolean;
  revisionBadge?: string;
  optionalToggle?: boolean;
  defaultSprintDays?: number[]; // e.g., [1, 2] for DL
}

export const SUBJECT_METADATA: Record<SubjectCode, SubjectMeta> = {
  GA: {
    code: 'GA',
    name: 'General Aptitude',
    shortName: 'GA',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    csMappedMarks: 15.0,
    daMappedMarks: 15.0,
    sequentialOrder: null,
    is2027Revised: false,
  },
  MATH: {
    code: 'MATH',
    name: 'Engineering & DA Mathematics',
    shortName: 'Maths',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    csMappedMarks: 13.0,
    daMappedMarks: 35.0,
    sequentialOrder: null,
    is2027Revised: false,
  },
  PDS_ALGO: {
    code: 'PDS_ALGO',
    name: 'Programming, DS & Algorithms',
    shortName: 'PDS & Algo',
    track: 'T2_BUCKET1',
    paperTags: ['CS', 'DA'],
    csMappedMarks: 19.4,
    daMappedMarks: 16.0,
    sequentialOrder: null,
    is2027Revised: false,
  },
  DL: {
    code: 'DL',
    name: 'Digital Logic',
    shortName: 'DL',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    csMappedMarks: 5.5,
    daMappedMarks: 0,
    sequentialOrder: 1,
    is2027Revised: true,
    revisionBadge: '2027 Explicit K-Map & Tabular Method',
    defaultSprintDays: [1],
  },
  COA: {
    code: 'COA',
    name: 'Computer Organization & Architecture',
    shortName: 'COA',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    csMappedMarks: 7.3,
    daMappedMarks: 0,
    sequentialOrder: 2,
    is2027Revised: true,
    revisionBadge: '2027 Control Unit & Cache Mapping Rescue (+7.3 CS)',
    optionalToggle: true,
    defaultSprintDays: [2],
  },
  OS: {
    code: 'OS',
    name: 'Operating Systems',
    shortName: 'OS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    csMappedMarks: 8.6,
    daMappedMarks: 0,
    sequentialOrder: 3,
    is2027Revised: false,
    defaultSprintDays: [2, 3],
  },
  DBMS: {
    code: 'DBMS',
    name: 'DBMS & Data Warehousing',
    shortName: 'DBMS / DW',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS', 'DA'],
    csMappedMarks: 7.1,
    daMappedMarks: 12.0,
    sequentialOrder: 4,
    is2027Revised: false,
    defaultSprintDays: [4, 5],
  },
  CN: {
    code: 'CN',
    name: 'Computer Networks',
    shortName: 'CN',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    csMappedMarks: 7.8,
    daMappedMarks: 0,
    sequentialOrder: 5,
    is2027Revised: true,
    revisionBadge: '2027 Streamlined (No UDP/ARP/DHCP/ICMP/SMTP/FTP)',
    defaultSprintDays: [6, 7],
  },
  TOC: {
    code: 'TOC',
    name: 'Theory of Computation',
    shortName: 'TOC',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    csMappedMarks: 8.1,
    daMappedMarks: 0,
    sequentialOrder: 6,
    is2027Revised: false,
    defaultSprintDays: [8, 9],
  },
  CD: {
    code: 'CD',
    name: 'Compiler Design',
    shortName: 'CD',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    csMappedMarks: 5.9,
    daMappedMarks: 0,
    sequentialOrder: 7,
    is2027Revised: false,
    defaultSprintDays: [10],
  },
  ML: {
    code: 'ML',
    name: 'Machine Learning',
    shortName: 'ML',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    csMappedMarks: 0,
    daMappedMarks: 13.0,
    sequentialOrder: 8,
    is2027Revised: false,
    defaultSprintDays: [11, 12],
  },
  AI: {
    code: 'AI',
    name: 'Artificial Intelligence',
    shortName: 'AI',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    csMappedMarks: 0,
    daMappedMarks: 9.0,
    sequentialOrder: 9,
    is2027Revised: false,
    defaultSprintDays: [13],
  },
};

export interface SyllabusSeedTopic {
  clientUuid: string;
  subjectCode: SubjectCode;
  track: Track;
  paperTags: PaperCode[];
  syllabusStatus: SyllabusStatus;
  title: string;
  subtag: string;
  examWeight: number;
  microNoteMarkdown: string;
}

export const GATE_2027_SYLLABUS_SEED: SyllabusSeedTopic[] = [
  // TRACK 1: GA
  {
    clientUuid: 'seed-ga-verbal',
    subjectCode: 'GA',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Verbal Aptitude & Reading Comprehension',
    subtag: 'Shared',
    examWeight: 5.0,
    microNoteMarkdown: 'Grammar agreements, prepositions, sentence inference, and critical reasoning.',
  },
  {
    clientUuid: 'seed-ga-quant',
    subjectCode: 'GA',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Quantitative Aptitude (Ratios, Permutations, Powers)',
    subtag: 'Shared',
    examWeight: 5.5,
    microNoteMarkdown: 'Percentages, ratios, work-time, logarithms, modular arithmetic, data interpretation.',
  },
  {
    clientUuid: 'seed-ga-analytical-spatial',
    subjectCode: 'GA',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Analytical & Spatial Aptitude (Venn, Folding, Rotation)',
    subtag: 'Shared',
    examWeight: 4.5,
    microNoteMarkdown: 'Syllogisms, paper folding/cutting, mirror/rotation invariants, 2D/3D patterns.',
  },

  // TRACK 1: MATH
  {
    clientUuid: 'seed-math-la-core',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Linear Algebra: Matrices, Determinants, Gaussian Elim, Eigenvalues & LU',
    subtag: 'Shared',
    examWeight: 6.5,
    microNoteMarkdown:
      '$$\\text{tr}(A)=\\sum \\lambda_i, \\quad \\det(A)=\\prod \\lambda_i, \\quad A = LU$$ System $Ax=b$ consistent iff $\\text{rank}(A)=\\text{rank}([A|b])$.',
  },
  {
    clientUuid: 'seed-math-la-da',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Linear Algebra Extensions: Vector Spaces, Rank-Nullity, Projections, Quadratic Forms & SVD',
    subtag: 'DA-Delta',
    examWeight: 5.5,
    microNoteMarkdown:
      '$$\\dim(V) = \\text{rank}(A) + \\text{nullity}(A), \\quad P = A(A^T A)^{-1}A^T, \\quad A = U \\Sigma V^T$$ Orthogonal matrix: $Q^T Q = I$.',
  },
  {
    clientUuid: 'seed-math-calc',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Calculus & Optimization: Limits, MVT, Taylor Series, Maxima/Minima & 1D Optimization',
    subtag: 'Shared',
    examWeight: 5.0,
    microNoteMarkdown:
      'L\'Hopital for $0/0, \\infty/\\infty$; Taylor: $f(x)=\\sum \\frac{f^{(n)}(a)}{n!}(x-a)^n$; local min when $f\'(x)=0, f\'\'(x)>0$.',
  },
  {
    clientUuid: 'seed-math-prob-core',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Probability & Distributions: Bayes, RV, PMF/PDF/CDF, Normal, Poisson, Exponential',
    subtag: 'Shared',
    examWeight: 8.0,
    microNoteMarkdown:
      '$$P(A|B)=\\frac{P(B|A)P(A)}{P(B)}$$ Memoryless Exponential: $P(X>s+t\\mid X>s)=P(X>t)$, $\\mathbb{E}[X]=1/\\lambda$.',
  },
  {
    clientUuid: 'seed-math-stat-inf',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Statistical Inference: Covariance, Conditional Expectation, CLT, CI, Z/t/Chi-Squared Tests',
    subtag: 'DA-Delta',
    examWeight: 6.5,
    microNoteMarkdown:
      'Law of Total Variance: $\\text{Var}(Y)=\\mathbb{E}[\\text{Var}(Y|X)] + \\text{Var}(\\mathbb{E}[Y|X])$. Standard Error $= \\sigma/\\sqrt{n}$.',
  },
  {
    clientUuid: 'seed-math-discrete-logic',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Discrete Math: Propositional & First-Order Logic, Sets, Relations, Posets & Lattices',
    subtag: 'CS-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      'Hasse diagrams, LUB/GLB, distributive vs complemented lattices, equivalence classes & Bell numbers.',
  },
  {
    clientUuid: 'seed-math-discrete-graphs',
    subjectCode: 'MATH',
    track: 'T1_PARALLEL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Discrete Math: Monoids, Groups, Graph Connectivity, Matching, Coloring & Recurrences',
    subtag: 'CS-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      'Euler formula: $v - e + f = 2$; Handshaking: $\\sum \\deg(v) = 2|E|$; Lagrange: $|H|$ divides $|G|$.',
  },

  // TRACK 2: BUCKET 1 (PDS_ALGO)
  {
    clientUuid: 'seed-pds-c',
    subjectCode: 'PDS_ALGO',
    track: 'T2_BUCKET1',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Programming in C: Pointers, Double Pointers, Arrays, Recursion, Scoping & Storage Classes',
    subtag: 'CS-Core',
    examWeight: 6.0,
    microNoteMarkdown:
      '```c\nint a[3][4]; // *(*(a+i)+j) == a[i][j]; sizeof(a) vs sizeof(&a[0])\n``` Watch `static` lifetime & static vs dynamic scoping.',
  },
  {
    clientUuid: 'seed-pds-python',
    subjectCode: 'PDS_ALGO',
    track: 'T2_BUCKET1',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Programming in Python: Mutability, Closures, Scope (LEGB), Recursion & Hand-Tracing',
    subtag: 'DA-Core',
    examWeight: 5.5,
    microNoteMarkdown:
      '```python\ndef f(x, lst=[]): lst.append(x); return lst # mutable default trap!\n``` Trace aliasing (`is` vs `==`) and slice copies.',
  },
  {
    clientUuid: 'seed-pds-ds',
    subjectCode: 'PDS_ALGO',
    track: 'T2_BUCKET1',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Data Structures: Arrays, Stacks, Queues, Linked Lists, Trees, BST, Heaps & Hashing',
    subtag: 'Shared',
    examWeight: 6.5,
    microNoteMarkdown:
      'Build-Heap takes $O(n)$; AVL height $\\le 1.44 \\log_2(n+2)$; open addressing load factor $\\alpha = n/m$.',
  },
  {
    clientUuid: 'seed-pds-algo-core',
    subjectCode: 'PDS_ALGO',
    track: 'T2_BUCKET1',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Core Algorithms: Searching, Sorting, Divide & Conquer, BFS/DFS, Shortest Paths & Asymptotics',
    subtag: 'Shared',
    examWeight: 6.5,
    microNoteMarkdown:
      'Master Theorem: $T(n)=aT(n/b)+f(n)$. Dijkstra fails on negative edges; Bellman-Ford detects negative cycles in $O(VE)$.',
  },
  {
    clientUuid: 'seed-pds-algo-adv',
    subjectCode: 'PDS_ALGO',
    track: 'T2_BUCKET1',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Advanced Algorithms: Greedy, Dynamic Programming & Minimum Spanning Trees (Kruskal/Prim)',
    subtag: 'CS-Delta',
    examWeight: 5.0,
    microNoteMarkdown:
      'Cut property for MST; Matrix Chain $O(n^3)$; 0/1 Knapsack $O(nW)$ pseudo-polynomial; Huffman optimal prefix code.',
  },

  // TRACK 3: 1. DIGITAL LOGIC (2027 REVISED)
  {
    clientUuid: 'seed-dl-minimization',
    subjectCode: 'DL',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'NEW_EXPLICIT_2027',
    title: 'Boolean Algebra, Algebraic Minimization, K-Map & Tabular (Quine-McCluskey) Method',
    subtag: '2027 Explicit',
    examWeight: 2.5,
    microNoteMarkdown:
      'Prime Implicants vs Essential Prime Implicants (EPIs) via Quine-McCluskey table; $n$-var Boolean functions $= 2^{2^n}$.',
  },
  {
    clientUuid: 'seed-dl-circuits',
    subjectCode: 'DL',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'NEW_EXPLICIT_2027',
    title: 'Design of Combinational & Sequential Circuits (MUX, Adders, Latches, Flip-Flops, Counters)',
    subtag: '2027 Explicit',
    examWeight: 2.0,
    microNoteMarkdown:
      'Setup/Hold time: $T_{\\text{clk}} \\ge t_{\\text{cq}} + t_{\\text{comb}} + t_{\\text{setup}}$. Excitation tables for SR, JK, D, T.',
  },
  {
    clientUuid: 'seed-dl-number-rep',
    subjectCode: 'DL',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Number Representations & Computer Arithmetic (Fixed & IEEE-754 Floating Point)',
    subtag: 'CS-Only',
    examWeight: 1.5,
    microNoteMarkdown:
      'IEEE-754 Single: 1 sign + 8 exp (bias 127) + 23 mantissa. 2\'s complement range: $[-2^{n-1}, 2^{n-1}-1]$.',
  },

  // TRACK 3: OPTIONAL COA RESCUE (2027 REVISED)
  {
    clientUuid: 'seed-coa-isa-alu',
    subjectCode: 'COA',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Machine Instructions, Addressing Modes & ALU Data-Path',
    subtag: 'COA Rescue',
    examWeight: 1.8,
    microNoteMarkdown: 'PC-relative, indexed, indirect addressing effective address calculations.',
  },
  {
    clientUuid: 'seed-coa-control-unit',
    subjectCode: 'COA',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'NEW_EXPLICIT_2027',
    title: 'Hardwired & Microprogrammed Control Unit Design',
    subtag: '2027 Explicit',
    examWeight: 1.8,
    microNoteMarkdown: 'Horizontal vs Vertical microprogramming bit-width savings; control signals & T-states.',
  },
  {
    clientUuid: 'seed-coa-cache-mem',
    subjectCode: 'COA',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'NEW_EXPLICIT_2027',
    title: 'Memory Interfacing, Hierarchy Performance & Cache Mapping (Direct, Set-Assoc, Write Policies)',
    subtag: '2027 Explicit',
    examWeight: 2.5,
    microNoteMarkdown:
      '$$\\text{AMAT} = H \\cdot t_c + (1-H) \\cdot (t_c + t_m)$$ Tag bits = AddrBits - IndexBits - BlockOffsetBits.',
  },
  {
    clientUuid: 'seed-coa-pipeline-io',
    subjectCode: 'COA',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Instruction Pipelining, Hazards & I/O Interface (Interrupt & DMA)',
    subtag: 'COA Rescue',
    examWeight: 2.0,
    microNoteMarkdown:
      'Speedup $S = \\frac{k \\cdot n}{k + n - 1 + \\text{stalls}}$; Cycle stealing vs Burst mode DMA.',
  },
  {
    clientUuid: 'seed-coa-removed-storage',
    subjectCode: 'COA',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'REMOVED_2027',
    title: '[Legacy 2026] Explicit Main Memory Chips & Secondary Storage (Magnetic Disk Tracks/Sectors)',
    subtag: 'Skip Legacy',
    examWeight: 0.1,
    microNoteMarkdown: 'Dropped from explicit 2027 COA phrasing; focus on cache mapping & memory hierarchy performance.',
  },

  // TRACK 3: 2. OPERATING SYSTEMS
  {
    clientUuid: 'seed-os-proc-sync',
    subjectCode: 'OS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'System Calls, Processes, Threads, IPC, Synchronization & Deadlocks',
    subtag: 'CS-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      'Fork creates $2^n - 1$ child processes. Semaphores: `wait(S)` & `signal(S)`; Banker\'s algorithm safety check.',
  },
  {
    clientUuid: 'seed-os-sched-mem',
    subjectCode: 'OS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'CPU & I/O Scheduling, Memory Management, Virtual Memory & File Systems',
    subtag: 'CS-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      '$$\\text{EMAT} = h(\\text{TLB}+m) + (1-h)(\\text{TLB}+2m)$$ Belady\'s anomaly occurs in FIFO, never in LRU/Optimal.',
  },

  // TRACK 3: 3. DBMS & DATA WAREHOUSING
  {
    clientUuid: 'seed-dbms-sql-norm',
    subjectCode: 'DBMS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'ER Model, Relational Algebra, Tuple Calculus, SQL, Integrity & Normal Forms (1NF–BCNF)',
    subtag: 'Shared',
    examWeight: 8.0,
    microNoteMarkdown:
      'Lossless join on $R_1 \\cap R_2$: intersection must be superkey of $R_1$ or $R_2$. SQL `NULL` yields UNKNOWN in 3-valued logic.',
  },
  {
    clientUuid: 'seed-dbms-indexing',
    subjectCode: 'DBMS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS', 'DA'],
    syllabusStatus: 'CORE_2027',
    title: 'File Organization & Indexing (B-Trees & B+ Trees)',
    subtag: 'Shared',
    examWeight: 3.5,
    microNoteMarkdown:
      'B+ Tree non-leaf order $p$: $p \\cdot P_{\\text{block}} + (p-1) \\cdot K \\le B$. All data pointers reside at leaves.',
  },
  {
    clientUuid: 'seed-dbms-tx',
    subjectCode: 'DBMS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Transactions & Concurrency Control (Conflict Serializability, 2PL, Timestamping)',
    subtag: 'CS-Delta',
    examWeight: 3.5,
    microNoteMarkdown:
      'Precedence graph acyclic $\\iff$ Conflict Serializable. Strict 2PL ensures cascadeless & recoverable schedules.',
  },
  {
    clientUuid: 'seed-dbms-dw-olap',
    subjectCode: 'DBMS',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Data Warehousing: Transformations, Multidimensional Schemas, OLAP Cubes & Hierarchies',
    subtag: 'DA-Delta',
    examWeight: 4.5,
    microNoteMarkdown:
      'Star vs Snowflake schema; Roll-up, Drill-down, Slice, Dice, Pivot; Min-Max & Z-score normalization.',
  },

  // TRACK 3: 4. COMPUTER NETWORKS (2027 STREAMLINED)
  {
    clientUuid: 'seed-cn-layer-mac',
    subjectCode: 'CN',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Layering, Switching (Circuit/Packet/VC), Error Detection (CRC), MAC & Ethernet',
    subtag: '2027 Core',
    examWeight: 2.5,
    microNoteMarkdown:
      'CSMA/CD: $T_t \\ge 2 T_p$; Slotted ALOHA max efficiency $1/e \\approx 36.8\\%$; Stop-and-Wait $\\eta = \\frac{1}{1+2a}$.',
  },
  {
    clientUuid: 'seed-cn-routing-ip',
    subjectCode: 'CN',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Distance-Vector & Link-State Routing, IPv4 Fragmentation, CIDR & NAT',
    subtag: '2027 Core',
    examWeight: 3.0,
    microNoteMarkdown:
      'Fragment data payload must be multiple of 8 bytes; Offset = byteIndex / 8. Count-to-infinity in Distance Vector.',
  },
  {
    clientUuid: 'seed-cn-tcp-app',
    subjectCode: 'CN',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'TCP Flow & Congestion Control, Socket API, DNS & HTTP',
    subtag: '2027 Core',
    examWeight: 2.8,
    microNoteMarkdown:
      'AIMD: Slow Start doubles cwnd per RTT until `ssthresh`; 3-dup ACK -> `ssthresh = cwnd/2`, `cwnd = ssthresh`.',
  },
  // REMOVED_2027 GUARD ITEMS FOR CN
  {
    clientUuid: 'seed-cn-removed-osi-udp',
    subjectCode: 'CN',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'REMOVED_2027',
    title: '[Removed 2027] OSI/TCP-IP Stack Models, Framing, Ethernet Bridging, Flooding & UDP',
    subtag: 'Skip Legacy',
    examWeight: 0.1,
    microNoteMarkdown: 'Explicitly removed in IIT Madras 2027 CS CN syllabus revision.',
  },
  {
    clientUuid: 'seed-cn-removed-aux-protocols',
    subjectCode: 'CN',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'REMOVED_2027',
    title: '[Removed 2027] ARP, DHCP, ICMP, SMTP, FTP & Email',
    subtag: 'Skip Legacy',
    examWeight: 0.1,
    microNoteMarkdown: 'Explicitly removed in IIT Madras 2027 CS CN syllabus revision.',
  },

  // TRACK 3: 5. THEORY OF COMPUTATION
  {
    clientUuid: 'seed-toc-reg-cfg',
    subjectCode: 'TOC',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Regular Expressions, Finite Automata (DFA/NFA), CFGs, PDAs & Pumping Lemma',
    subtag: 'CS-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      'Myhill-Nerode min DFA states; Regular closed under complement & intersection; CFL NOT closed under intersection/complement.',
  },
  {
    clientUuid: 'seed-toc-tm-undec',
    subjectCode: 'TOC',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Turing Machines, Recursive vs RE Languages, Rice Theorem & Undecidability',
    subtag: 'CS-Only',
    examWeight: 3.8,
    microNoteMarkdown:
      'If $L$ and $\\overline{L}$ are both RE, then $L$ is Recursive. Halting problem is RE but not Recursive.',
  },

  // TRACK 3: 6. COMPILER DESIGN
  {
    clientUuid: 'seed-cd-lex-parse',
    subjectCode: 'CD',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Lexical Analysis, LL(1), SLR(1), LALR(1), CLR(1) Parsing & Syntax-Directed Translation',
    subtag: 'CS-Only',
    examWeight: 3.5,
    microNoteMarkdown:
      'Power: $LL(1) < SLR(1) < LALR(1) < CLR(1)$. S-attributed = Bottom-up; L-attributed = Top-down.',
  },
  {
    clientUuid: 'seed-cd-ir-opt',
    subjectCode: 'CD',
    track: 'T3_SEQUENTIAL',
    paperTags: ['CS'],
    syllabusStatus: 'CORE_2027',
    title: 'Runtime Environments, Three-Address Code, Local Optimization & Data-Flow Analysis',
    subtag: 'CS-Only',
    examWeight: 2.8,
    microNoteMarkdown:
      'Live variable analysis (backward, union); Reaching definitions; Constant propagation & Common Subexpression Elimination.',
  },

  // TRACK 3: 7. MACHINE LEARNING
  {
    clientUuid: 'seed-ml-supervised',
    subjectCode: 'ML',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Supervised Learning: Linear/Ridge/Logistic Regression, kNN, Naive Bayes, LDA, SVM & Trees',
    subtag: 'DA-Only',
    examWeight: 7.5,
    microNoteMarkdown:
      'Ridge: $\\hat{\\beta} = (X^TX + \\lambda I)^{-1}X^Ty$. SVM margin $= 2/\\|w\\|$; Gini $= 1 - \\sum p_i^2$.',
  },
  {
    clientUuid: 'seed-ml-nn-eval',
    subjectCode: 'ML',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Bias-Variance, LOO/k-Fold CV, MLP/Feed-Forward Neural Nets, k-Means, Clustering & PCA',
    subtag: 'DA-Only',
    examWeight: 5.5,
    microNoteMarkdown:
      'PCA projects onto top-$k$ eigenvectors of covariance matrix $\\Sigma$; Variance captured $= \\sum_{i=1}^k \\lambda_i / \\text{tr}(\\Sigma)$.',
  },

  // TRACK 3: 8. ARTIFICIAL INTELLIGENCE
  {
    clientUuid: 'seed-ai-search',
    subjectCode: 'AI',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Search: Uninformed, Informed (A*, Admissible/Consistent Heuristics) & Minimax / Alpha-Beta',
    subtag: 'DA-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      'Consistent heuristic ($h(n) \\le c(n,n\') + h(n\')$) guarantees A* optimality without re-opening closed nodes.',
  },
  {
    clientUuid: 'seed-ai-logic-bayes',
    subjectCode: 'AI',
    track: 'T3_SEQUENTIAL',
    paperTags: ['DA'],
    syllabusStatus: 'CORE_2027',
    title: 'Propositional/Predicate Logic & Bayesian Networks (D-Separation, Variable Elimination, Sampling)',
    subtag: 'DA-Only',
    examWeight: 4.5,
    microNoteMarkdown:
      'Head-to-head (collider) $A \\to C \\leftarrow B$ is BLOCKED unless $C$ or descendant of $C$ is observed.',
  },
];

export interface InstituteBenchmark {
  institute: string;
  program: string;
  paper: PaperCode;
  cutoffScore: number;
  note: string;
}

export const INSTITUTE_BENCHMARKS: InstituteBenchmark[] = [
  { institute: 'IISc Bengaluru', program: 'M.Tech AI (2026-27 Call)', paper: 'CS', cutoffScore: 880, note: 'Top ~1% CS rank' },
  { institute: 'IISc Bengaluru', program: 'M.Tech CDS (2026-27 Call)', paper: 'CS', cutoffScore: 790, note: 'Approx 68+ CS marks' },
  { institute: 'IIT Delhi', program: 'M.Tech CSE', paper: 'CS', cutoffScore: 800, note: 'Approx 69+ CS marks' },
  { institute: 'NIT Trichy', program: 'M.Tech CSE (CCMT R1 OPEN)', paper: 'CS', cutoffScore: 782, note: '~67m estimated on 2026 scale' },
  { institute: 'IISc Bengaluru', program: 'M.Tech AI (2026-27 Call)', paper: 'DA', cutoffScore: 820, note: '~65 DA marks' },
  { institute: 'IISc Bengaluru', program: 'M.Tech CDS (2026-27 Call)', paper: 'DA', cutoffScore: 780, note: '~62 DA marks' },
  { institute: 'NIT Trichy', program: 'M.Tech Data Analytics (CCMT R1)', paper: 'DA', cutoffScore: 747, note: '~59 DA marks' },
];

export const DEFAULT_EXAM_TARGETS = [
  {
    code: 'CS' as const,
    label: 'GATE 2027 CSE (Tentative)',
    examDateTime: '2027-02-06T09:30:00+05:30',
    shift: 'FN' as const,
    targetScore: 800,
  },
  {
    code: 'DA' as const,
    label: 'GATE 2027 DA (Tentative)',
    examDateTime: '2027-02-14T09:30:00+05:30',
    shift: 'FN' as const,
    targetScore: 780,
  },
];

export const DEFAULT_COMMANDMENTS = [
  'Never spend > 3 minutes on a stubborn question in Pass 1 — flag and move.',
  'Read units, 0-based vs 1-based indexing, and NOT/FALSE keywords twice before clicking.',
  'Test all 4 options of every MSQ independently as True/False.',
  'Retain D + 2 significant digits via MS/MR on the TCS iON calculator before final NAT rounding.',
  'Never blindly guess a 4-option MCQ when 0 options are eliminated (EV = 0, variance tax high).',
];

export const DEFAULT_IMPLEMENTATION_INTENTIONS = [
  {
    id: 'if-then-1',
    ifCue: 'If I wake up at 07:00 and feel inertia starting Maths',
    thenAction: 'Then I will run 15 minutes of GA + 3 FSRS revision cards immediately before opening any feed.',
    active: true,
  },
  {
    id: 'if-then-2',
    ifCue: 'If I feel stuck on a single topic or PYQ for > 25 minutes',
    thenAction: 'Then I will log it in the 24-Hour Doubt Diary and switch to the next queued block.',
    active: true,
  },
  {
    id: 'if-then-3',
    ifCue: 'If I feel an urge to check my phone during a 90/15 block',
    thenAction: 'Then I will press Ctrl+K to dump the thought into the Distraction Parking Lot and return to the timer.',
    active: true,
  },
];
