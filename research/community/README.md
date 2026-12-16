# Community submissions

Separate from verified research. Nothing here is a verified fact. See research/decisions/ADR-0009-community-submissions.md.

- Schema: research/schemas/community-submission.schema.json (draft 2020-12).
- examples/: fake example submissions, labelled EXAMPLE ONLY. They are not real submissions and must never be cited.
- Real submissions are not committed to this public repo. They go to private storage (proposed: R2 prefix community/), pending Seb's decision.
- A submission never edits catalog claims. A reviewer may promote one into src-, clm- or ast- records that cite the sub- id.

Check the examples:
```
python3 -c "import json,glob; from jsonschema import Draft202012Validator as V; s=json.load(open('research/schemas/community-submission.schema.json')); [print(f, not list(V(s).iter_errors(json.load(open(f))))) for f in sorted(glob.glob('research/community/examples/*.json'))]"
```
