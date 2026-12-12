-- No personal identities or unverified scholarship records are seeded.
insert into public.scholarships
  (title, country, degree, funding, deadline, source, checked_on, requirements, published)
values
  (
    'Chinese Government Scholarship Type A (HEC Pakistan)', 'China', 'Bachelor / Master / PhD',
    'Competitive Chinese Scholarship Council awards through HEC nomination.',
    date '2027-01-05',
    'https://www.hec.gov.pk/english/scholarshipsgrants/lao/CGSP/Pages/default.aspx', date '2026-12-13',
    'HEC nominates eligible applicants from Pakistan for Type A. Submit the HEC application by 4 pm Pakistan time and follow the separate Chinese portal instructions. Undergraduate applicants must take the CSCA. Review the official call for degree-specific requirements.',
    true
  ),
  (
    'US–Pakistan Knowledge Corridor PhD Scholarship', 'United States', 'PhD',
    'The HEC scholarship category determines the tuition support.', date '2027-03-30',
    'https://www.hec.gov.pk/english/scholarshipsgrants/us-pakcorridor/pages/default.aspx', date '2026-12-13',
    'For Pakistani or AJK nationals applying to the Fall 2027 PhD intake. The programme requires at least 16 years of formal education. Check the current call for eligible US universities, the admission and GRE or HAT requirements, and the age limit for your category.',
    true
  )
on conflict (title) do nothing;
