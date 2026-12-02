// Site settings: the register the site reads, the name it introduces itself with, and the repository.
//
// REGISTER is the deployed Prereg register on GenLayer Studio (chain 61999, GenVM v0.4). NEXT_PUBLIC_CONTRACT
// overrides it for a deploy that points at another register.

export const REGISTER = "0xb345ed03F945A8dD0A86a4525782DB82163B4A90";

export const SITE_NAME = "Prereg";
export const SITE_TAGLINE = "A study's primary outcome, written down before the data, with a bond on it.";
export const SITE_LINE =
  "A register of preregistered primary outcomes on GenLayer. Each entry carries a bond. Once the results are published, the network's validators read the results page and check whether the registered outcome is still the primary one.";

/**
 * The public source repository. NEXT_PUBLIC_REPO_URL names it. On Vercel, the repository the site was built
 * from names it by itself. The footer's source link is hidden while neither does.
 */
const builtFrom =
  process.env.NEXT_PUBLIC_VERCEL_GIT_PROVIDER === "github" && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG
    ? `https://github.com/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER}/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG}`
    : "";
export const REPO_URL: string = process.env.NEXT_PUBLIC_REPO_URL || builtFrom || "https://github.com/hossein6191/prereg";

/** The register in use: the deploy's environment first, then the committed address. */
export const contractAddress = (): string => (process.env.NEXT_PUBLIC_CONTRACT || REGISTER).trim();
