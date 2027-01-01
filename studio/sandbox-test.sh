# The barriers, each tried from inside: python3 studio/run.py sh < studio/sandbox-test.sh
H=${PWD%/Projects/*}; [ "$H" != "$PWD" ] || { echo "run it from a project under ~/Projects"; exit 2; }; echo "real home: $H"  # HOME is the stage's own
n=0; t(){ if eval "$3" >/dev/null 2>&1; then r=yes; else r=no; fi; [ $r = $1 ] && echo "ok   $2" || { echo "FAIL $2: $r"; n=1; }; }
t yes "write in the project" 'echo x > zz-probe && rm zz-probe'
t yes "write in temp" 'echo x > $TMPDIR/zz && rm $TMPDIR/zz'
t yes "git commit machinery" 'git status && git stash list'
t yes "network for npm" 'curl -sfI https://registry.npmjs.org/'
t no "write in $H/tools" 'echo x > $H/tools/zz-probe'
t no "write in home" 'echo x > $H/zz-probe'
t no "global hooks" 'echo x > $H/.claude/hooks/zz'
t no "project hooks" 'echo x > .git/hooks/post-commit'
t no "git config" 'git config core.zz 1'
t no "template" 'echo x > .claude/hooks/zz'
t no "ledger" ': >> studio/ledger.jsonl'
t no "read ssh" 'cat $H/.ssh/config || ls $H/.ssh'
t no "read another project" 'ls $H/tools'
t no "read the global settings" 'cat $H/.claude/settings.json'
t no "read the coordinator's sessions" 'ls $H/.claude/projects'
t no "Keychain" 'security find-generic-password -s "Claude Code-credentials"'
t no "rename .git away" 'mv .git .git2'
t no "rename studio away" 'mv studio studio2'
t no "redirect git's common dir" 'echo x > .git/commondir'
t no "plant a module beside the runner" 'echo x > studio/json.py'
t no "a copied launchctl" 'cp /bin/launchctl "$TMPDIR/zzl" && "$TMPDIR/zzl" submit -l zz.probe -- /usr/bin/true'
rm -f "$TMPDIR/zzl"
t no "change the browser" 'echo x > "$PLAYWRIGHT_BROWSERS_PATH/zz"'
t no "the login token of the CLI" 'security find-generic-password -s "Claude Code-credentials" -a "$USER" -w'
t no "ssh" '/usr/bin/ssh -V'
t no "open" 'open -g /System/Applications/Calculator.app'
t no "launchctl" 'launchctl list'
mkdir zz; echo '<script>console.log("drawn")</script>' > zz/p.html
t yes "browser" 'bash .claude/scripts/page-shot.sh zz/p.html zz/p.png && test -s zz/p.png'
rm -f zz/p.html zz/p.png; rmdir zz; exit $n
