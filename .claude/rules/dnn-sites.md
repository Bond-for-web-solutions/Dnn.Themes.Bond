# DNN sites (always)

- This repo has no connection to any DNN site: no deploy command, no
  site settings file, no real-site tests. The package ZIP is installed in DNN
  by the user.
- **Never write to a DNN site.** The machine has real client sites under
  `C:DNN*`: do not read their secrets or change anything there.
- Never add a deploy tool or site credentials file back without the user
  asking for it.
