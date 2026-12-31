import type {
  AddComment,
  Approve,
  AskForReview,
  ChangeComment,
  ChangeProject,
  Changes,
  ChangeScope,
  Claim,
  ClaimCheck,
  Comment,
  CommitDetail,
  Computer,
  Decide,
  Delivery,
  FileDiff,
  LinkRequest,
  ListedTopic,
  Looked,
  MachineStatus,
  News,
  Project,
  RegisterPhone,
  RepoFile,
  ReviewFiles,
  ReviewSettings,
  SamplesOfChange,
  SamplesOfProject,
  SendToAgent,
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
  unreviewed(projectId: string): Promise<Unreviewed>;
  askForReview(projectId: string, change: AskForReview): Promise<Delivery>;
  samples(projectId: string): Promise<SamplesOfProject>;
  lookAt(projectId: string, area: string): Promise<Looked>;
  sampledFile(projectId: string, area: string, path: string): Promise<RepoFile>;
  topics(): Promise<ListedTopic[]>;
  topic(topicId: string): Promise<TopicDetail>;
  media(topicId: string): Promise<string>;
  recheck(topicId: string, claimIds: string[] | undefined): Promise<ClaimCheck[]>;
  decide(topicId: string, claimId: string, decision: Decide): Promise<Claim>;
  undecide(topicId: string, claimId: string): Promise<Claim>;
  addComment(topicId: string, comment: AddComment): Promise<Comment>;
  changeComment(topicId: string, commentId: string, changes: ChangeComment): Promise<Comment>;
  send(topicId: string, comments: SendToAgent): Promise<Delivery>;
  approve(topicId: string, approval: Approve): Promise<Comment>;
  deliveries(topicId: string): Promise<Delivery[]>;
  changes(topicId: string, scope: ChangeScope): Promise<Changes>;
  reviewFiles(topicId: string, files: ReviewFiles): Promise<void>;
  lookAgain(topicId: string): Promise<void>;
  askAgain(topicId: string): Promise<Delivery>;
  changeSamples(topicId: string): Promise<SamplesOfChange>;
  lookAtChange(topicId: string): Promise<Looked>;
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
