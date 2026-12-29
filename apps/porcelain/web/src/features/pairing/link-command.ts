const cli = "node apps/porcelain/daemon/src/cli.ts";

export const linkCommand = `${cli} token`;
export const reviewCommand = `${cli} topic upsert --worktree ~/code/my-app --slug my-change --title "My change"`;
export const accountLinkCommand = `${cli} link`;
