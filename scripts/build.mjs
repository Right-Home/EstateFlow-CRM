import { spawnSync } from "node:child_process";
function run(command,args) {
  const result=spawnSync(command,args,{stdio:"inherit",shell:process.platform==="win32"});
  if(result.status!==0)process.exit(result.status||1);
}
run("prisma",["generate"]);
run("next",["build"]);
// Apply only versioned, non-reset migrations to the production database after a successful build.
if(process.env.VERCEL_ENV==="production")run("prisma",["migrate","deploy"]);
