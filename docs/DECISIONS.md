# Decisions

- Use the caller's Supabase JWT for data access. Ordinary API and admin workflows use no service role key.
- Keep private verification evidence and public mentor directory fields separate. Directory results use a restricted projection.
- Lock mentor capacity during acceptance. Unique open pairs prevent duplicate outstanding requests.
- Retain the supplied weights as a versioned research baseline. Missing information earns zero points and remains visible in the breakdown.
- Start with one checked programme family. Programme deadlines and funding estimates need individual consortium sources.
- Use structured catalogue retrieval for the small corpus. Embeddings add operational cost without a measured retrieval benefit at this size.
# V2 milestone decisions

- Preserve the app’s current palette, navigation and stack. Use the existing enrolment, role and catalogue contracts before expanding the database.
- Use a separate enhancement branch for the audit and first implementation. Leave the working hosted API and production data on the existing deployment while isolating provider and browser checks.
- Keep the matching engine deterministic. Expose factor contributions without changing scoring weights. Use documented profile fields to calculate completeness independently of eligibility.
