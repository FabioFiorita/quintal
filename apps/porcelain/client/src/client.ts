import type {
  AddComment,
  Approve,
  AskForReview,
  ChangeComment,
  ChangeProject,
  Changes,
  ChangeScope,
  Comment,
  CommitDetail,
  Computer,
  Delivery,
  FileDiff,
  FindPatterns,
  LinkRequest,
  ListedTopic,
  MachineStatus,
  News,
  PatternsOfProject,
  Project,
  RegisterPhone,
  ProjectTree,
  RepoFile,
  ReviewFiles,
  ReviewSettings,
  SendToAgent,
  StartThread,
  ThreadStarter,
  Topic,
  TopicDetail,
  Tree,
  Unreviewed,
} from "@porcelain/contracts";
import type { AccountClient } from "@quintal/auth/client";

export interface DiffAsked {
  readonly scope: ChangeScope;
  readonly path: string;
  readonly comment?: string | undefined;
}

export interface PorcelainClient extends AccountClient {
  computers(): Promise<Computer[]>;
  removeComputer(computerId: string): Promise<void>;
  machine(computerId: string): Promise<MachineStatus>;
  linkRequest(code: string): Promise<LinkRequest>;
  approveLink(code: string): Promise<void>;
  settings(): Promise<ReviewSettings>;
  saveSettings(settings: ReviewSettings): Promise<ReviewSettings>;
  registerPhone(phone: RegisterPhone): Promise<void>;
  news(signal: AbortSignal): Promise<News>;
  projects(): Promise<Project[]>;
  changeProject(projectId: string, changes: ChangeProject): Promise<Project>;
  removeProject(projectId: string): Promise<void>;
  unreviewed(projectId: string): Promise<Unreviewed>;
  askForReview(projectId: string, change: AskForReview): Promise<Delivery>;
  projectTree(projectId: string): Promise<ProjectTree>;
  projectFile(projectId: string, path: string): Promise<RepoFile>;
  patterns(projectId: string): Promise<PatternsOfProject>;
  findPatterns(projectId: string, asked: FindPatterns): Promise<void>;
  patternFile(projectId: string, area: string, path: string): Promise<RepoFile>;
  threadStarter(projectId: string): Promise<ThreadStarter>;
  startThread(projectId: string, thread: StartThread): Promise<boolean>;
  topics(): Promise<ListedTopic[]>;
  topic(topicId: string): Promise<TopicDetail>;
  media(topicId: string): Promise<string>;
  addComment(topicId: string, comment: AddComment): Promise<Comment>;
  changeComment(topicId: string, commentId: string, changes: ChangeComment): Promise<Comment>;
  send(topicId: string, comments: SendToAgent): Promise<Delivery>;
  approve(topicId: string, approval: Approve): Promise<Comment>;
  deliveries(topicId: string): Promise<Delivery[]>;
  changes(topicId: string, scope: ChangeScope): Promise<Changes>;
  reviewFiles(topicId: string, files: ReviewFiles): Promise<void>;
  lookAgain(topicId: string): Promise<void>;
  askAgain(topicId: string): Promise<Delivery>;
  fileDiff(topicId: string, asked: DiffAsked, signal?: AbortSignal): Promise<FileDiff>;
  tree(topicId: string): Promise<Tree>;
  file(topicId: string, path: string): Promise<RepoFile>;
  commitDetail(topicId: string, sha: string): Promise<CommitDetail>;
  canPull(topicId: string): Promise<boolean>;
  pull(topicId: string): Promise<void>;
  label(topicId: string, labels: string[]): Promise<Topic>;
  archive(topicId: string, archived: boolean): Promise<Topic>;
  remove(topicId: string): Promise<void>;
}
