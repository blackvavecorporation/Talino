import {execFileSync} from 'node:child_process'
process.env.CF_BUILD='1'
execFileSync(process.execPath,['node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit'})
