export const nodeVersion = 24;

export const readme = `# Porcelain

Your agent says it's done. See if it is.

Porcelain explains each part of a change beside its code and pictures, and warns you when something looks wrong. This
package is the part that runs on the computer where the code is, on macOS or Linux. You read on your phone, your Mac or any browser.

\`\`\`sh
npm install --global @fabiofiorita/porcelain
porcelain daemon install
porcelain link
\`\`\`

\`daemon install\` keeps Porcelain running in the background, and starts it again when you sign in to this computer.
\`link\` connects this computer to your account, through Cloudflare's \`cloudflared\`, which you install first.
For now, linking a computer is by invitation.
\`porcelain guide\` tells an agent how to write a review. After an update, run \`daemon install\` again.

It needs Node.js ${nodeVersion} or newer. On a Mac, the Porcelain app does all of this for you.

https://porcelain.fabiofiorita.com
`;
