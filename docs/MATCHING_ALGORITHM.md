# Mentor ranking

Filter to approved mentors accepting requests with active mentees below capacity. Normalize each term by trimming and lowercasing, then remove duplicates. For each factor divide the number of requested terms matched by the number requested. Missing values receive zero and carry a missing-information marker. Multiply by the factor's weight and sum. Weights total 100. Ties sort by stable mentor identifier. Availability as a scored factor describes schedule overlap after the initial capacity filter.

Weighted-v1 uses 25 for scholarship, 20 for field, 15 for country, 10 for degree, 15 for assistance, 10 for availability and 5 for language. These are research assumptions. The function accepts replacement weights. Free-text spelling differences can lower scores. A pilot should inform controlled vocabularies and weight revisions.
# V2 explanations

The mobile directory exposes each existing weighted factor, its contribution, and any matched values. The UI distinguishes missing data from preferences with no overlap and displays current available places. Invalid older trait values are treated as missing. The score uses the fixed denominator and affects ordering. It does not indicate a probability of successful mentorship.
