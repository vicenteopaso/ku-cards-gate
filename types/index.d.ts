// The shapes that the modules in src/ share. Types only: nothing here runs.

export interface Line {
  type: "+" | "-" | " " | "@";
  /** Line number in the new file, or in the old one for removed lines. */
  n: number;
  text: string;
}

export interface ChangedFile {
  path: string;
  previousPath?: string;
  status: string;
  base: string;
  ext: string;
  lines: Line[];
  added: Line[];
  removed: Line[];
}

/** One entry of GitHub's "list pull request files", checked. */
export interface ListedFile {
  filename: string;
  previousFilename?: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}

/** Something the diff does that a card asks about. */
export interface Finding {
  /** Verb for a sentence: "the diff ADDS date-fns". */
  does: string;
  name: string;
  path: string;
  line?: number;
  /** Any of these in an answer counts as naming the finding. */
  terms: string[];
  /** Do not accept a term inside a longer hyphenated word. */
  exact?: boolean;
}

export interface DetectContext {
  /** Owner of the repository. Their own packages and actions are not "someone else's". */
  owner?: string;
  /** Environment variables that the base branch already lists. */
  knownVariables?: string[];
  /** What the base branch depends on, as "kind name". */
  knownDependencies?: string[];
  /** Copyright holders in the licence file of the base branch. Their code is not borrowed. */
  holders?: string[];
  /** Files that nobody reads, such as vendored or minified ones. */
  generated?: { path: string; status: string }[];
  /** What the detectors before this one found, by trigger. */
  found?: Record<string, Finding[]>;
}

export type Detector = (files: ChangedFile[], ctx?: DetectContext) => Finding[];

export interface Card {
  id: string;
  title: string;
  question: string;
  /** "triggered", "always", "author", "reviewer", "release", or "custom" for a card from the settings. */
  kind: string;
  number?: number;
  trigger?: string;
  /** "accepted" when a bare "nothing" is a fair answer. */
  nothing?: string;
  good?: string;
  weak?: string;
  source?: string;
  files?: { png: string };
  /** Custom cards only. */
  paths?: string[];
}

export interface Deck {
  name: string;
  longName: string;
  prefix: string;
  version: string;
  author: string;
  repository: string;
  tag: string;
  licence: { id: string; name: string };
  cards: Card[];
}

export interface Filter {
  labels: string[];
  authors: string[];
}

export interface Config {
  cards: Record<string, string>;
  custom: Card[];
  ignore: string[];
  only: Filter;
  skip: Filter;
  images: boolean;
  /** Ask one fixed card and draw the others for each pull request. Null asks the same ones every time. */
  shuffle: { fixed: string } | null;
  /** The folder that keeps the answers of every pull request. Null keeps them nowhere. */
  ledger: string | null;
  /** What happens with an answer that calls for action while nobody has dealt with it: show it, or fail as well. */
  followUps: "show" | "block";
  /** When the cards of kind "release" come into play, and which of them are required then. */
  release: { branches: string[]; labels: string[]; cards: string[] };
}

export type AnswerKind = "empty" | "placeholder" | "copied" | "nothing" | "vague" | "text";
export type Status =
  "answered" | "missing" | "placeholder" | "copied" | "vague" | "repeated" | "contradicted" | "unnamed";

/** The fixed card, one drawn for this pull request, or one dealt instead of the card with this number. */
export interface Dealt {
  how: "fixed" | "drawn" | "instead";
  of?: string;
}

export interface Row {
  /** Answered although nobody asked: shown, and not counted. */
  extra?: boolean;
  card: Card;
  answer?: string;
  findings: Finding[];
  status: Status;
  /** The answer is a bare "nothing", and that is fine. */
  nothing?: boolean;
  /** The answer says that the question does not fit, and another one was dealt. */
  unfit?: boolean;
  /** Only with a shuffle: how the question got here. */
  dealt?: Dealt;
  /** The older entry that has the same answer. */
  keptIn?: string;
  /** What the answer leaves out or contradicts. */
  unnamed?: Finding[];
  /** The words of the answer that call for action, as long as nobody has dealt with them. */
  calls?: string[];
}

export interface Judgement {
  answered: Row[];
  open: Row[];
  /** Those of both that call for action. */
  followUps: Row[];
  /** A question for the reviewer to ask. */
  suggestion?: Card;
  /** A question to ask before a release. */
  beforeRelease?: Card;
}

export type Mode = "block" | "advise";

/** Where the author answers: in the description, or in a new file where nothing can read that. */
export type Place = "description" | "description, then run again" | "file";

/** What this pull request brings to the ledger. */
export interface LedgerPart {
  folder: string;
  number: number;
  /** Its new files, which hold answers. */
  entries: string[];
  /** The path is "" for the description. */
  problems: { path: string; problem: "rewritten" | "secret"; restore?: string }[];
  /** Are the answers in the description kept after the merge? Null when nobody can tell. */
  saved: boolean | null;
}

/** The parts of the webhook payload that the gate uses, checked. */
export interface PullRequest {
  number: number;
  /** Null when the pipeline did not hand over the description. The answers are in a new file then. */
  body: string | null;
  /** Null when the pipeline does not say who it is. */
  author: string | null;
  /** Null when the pipeline does not say which there are. */
  labels: string[] | null;
  changedFiles: number;
  baseBranch: string;
  /** Noted by GitHub when it last looked at this pull request. It stays behind when the base branch moves on. */
  baseSha: string;
  headSha: string;
}

export interface GateEvent {
  name: string;
  owner?: string;
  pullRequest?: PullRequest;
}

/** What the command knows about the change before it reads it. */
export interface Change {
  number: number;
  /** The branch it goes into. */
  base: string;
  mode: Mode;
  configPath: string;
  labels: string[] | null;
  owner?: string;
}

export interface FileText {
  path: string;
  text: string;
}

export interface Comment {
  id: number;
  body: string;
}

export interface Api {
  raw(path: string, ref: string): Promise<string>;
  optional(path: string, ref: string): Promise<string | null>;
  /** The commit that a branch points to now. */
  tip(branch: string): Promise<string>;
  /** The commit where a change left its base branch, which is where its diff starts. */
  mergeBase(base: string, head: string): Promise<string>;
  /** Every file at a commit, by its path. */
  paths(ref: string): Promise<string[]>;
  /** Every text file in a folder at a commit, three levels deep. Empty when there is no such folder. */
  folder(path: string, ref: string): Promise<FileText[]>;
  changedFiles(number: number): Promise<number>;
  files(number: number): Promise<ListedFile[]>;
  findComment(number: number, marker: string): Promise<Comment | null>;
  createComment(number: number, body: string): Promise<void>;
  updateComment(id: number, body: string): Promise<void>;
}

/** What a push says that the action for the ledger needs. */
export interface PushEvent {
  ref: string;
  defaultBranch: string;
  /** Empty when somebody started the workflow by hand. */
  commits: string[];
}

/** A pull request as it is after the merge. */
export interface Merged {
  number: number;
  title: string;
  body: string;
  url: string;
  merged: boolean;
  /** The branches it came from and went into. */
  base: string;
  head: string;
}

export type Refusal = { result: "refused"; reason: string };

/** GitHub, for the action that writes entries of the ledger. */
export interface Store extends Pick<Api, "tip" | "optional" | "folder"> {
  wait(ms: number): Promise<void>;
  /** For each commit, the pull requests that it belongs to. */
  pullsBehind(commits: string[]): Promise<Merged[][]>;
  pull(number: number): Promise<Merged | null>;
  /** Add a new file. "moved": the branch got another commit in between. "gone": there is no such branch. */
  add(
    path: string,
    text: string,
    message: string,
    branch: string,
  ): Promise<{ result: "added" | "moved" | "exists" | "gone" } | Refusal>;
  /** The commit that a branch points to, or null when there is no such branch. */
  branch(name: string): Promise<string | null>;
  /** False when it was there already. */
  createBranch(name: string, sha: string): Promise<boolean>;
  /** Delete a branch, but only if it still points to this commit. */
  removeBranch(name: string, sha: string): Promise<boolean>;
  /** The number of the open pull request from one branch into another. */
  openPull(head: string, into: string): Promise<number | null>;
  createPull(pull: {
    title: string;
    body: string;
    head: string;
    base: string;
  }): Promise<{ result: "opened" } | { result: "forbidden" } | Refusal>;
}

export type Say = (title: string, message: string) => void;

export interface Reporter {
  notice: Say;
  warning: Say;
  error: Say;
}

export interface Outcome {
  result: "pass" | "fail" | "advise" | "skipped" | "error";
  open: string[];
  /** Markdown for the job summary, or "". */
  summary: string;
  failed: boolean;
  /** What was judged, when it came to that. */
  judged?: Judged;
}

export interface Judged {
  result: Judgement;
  ledger?: LedgerPart;
  notes: string[];
  place: Place;
  /** The follow-ups that the check waits for. */
  waits: Row[];
}
