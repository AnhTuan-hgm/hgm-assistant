# scripts

- `refresh-registry.sh`: rebuilds `registry/projects.md` from local clones and GitHub. Read-only against repos.
- `speak-reply.sh`: Stop hook. Speaks the last reply through `speak.sh`: Voicebox profile "Alex" while the Voicebox app is open, else ElevenLabs Sarah, else macOS `say`. See the Voice section in `CLAUDE.md` for env knobs.
- `last-reply.py`: pulls the last assistant text out of a transcript and strips markdown for speech. Second argument caps length at a sentence boundary.

The ElevenLabs key lives only in macOS Keychain:

```bash
security add-generic-password -a "$USER" -s elevenlabs-api-key -w '<key>' -U
```
