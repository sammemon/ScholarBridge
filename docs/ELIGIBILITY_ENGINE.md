# Scholarship eligibility

ScholarMind uses these same rules on confirmed published records. Erasmus uses explicit qualification and graduation timing, and selected HEC calls accept explicit requirement answers. Questions requiring official confirmation remain unresolved.

The deterministic engine in `packages/matching-engine/eligibility.ts` maps supported programmes to maintained official requirements. The HEC checks are bound to the recorded source and exact call deadline. Erasmus checks the degree condition at programme-family level and directs the student to the individual consortium.

Answers stay in the current screen. HEC checks distinguish met requirements, gaps and items to confirm. Gap guidance links back to official criteria. Students can explicitly save recommended actions to their preparation list. The application tracker uses the signed-in student’s ownership and the database deduplicates retried actions.

The comparison screen shows published catalogue fields for up to three programmes and directs missing requirements to official instructions. Its fields describe existing scholarship records. Profile completeness counts ten key fields and has no effect on eligibility or acceptance.

The HEC what-if screen copies the current answers, recalculates the result locally, and restores the original answers on exit. It does not offer task saving while a hypothetical result is visible. Versioned history, numeric GPA equivalence and simulations for other programmes remain open. Academic profile inputs are not automatically treated as verified evidence. Check [official Erasmus guidance](https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters), [HEC China criteria](https://www.hec.gov.pk/english/scholarshipsgrants/lao/CGSP/Pages/Eligibility-Criteria.aspx), and [HEC Knowledge Corridor guidance](https://www.hec.gov.pk/english/scholarshipsgrants/US-Pakcorridor/Pages/FAQ.aspx) for the maintained sources.
