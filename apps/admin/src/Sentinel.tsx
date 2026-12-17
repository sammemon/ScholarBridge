export default function Sentinel({
	students,
	mentors,
}: {
	students?: number;
	mentors?: number;
}) {
	return (
		<section className="sentinel-console" aria-labelledby="sentinel-title">
			<h2 id="sentinel-title">Sentinel verification workspace</h2>
			<p>
				Run Sentinel in a student or mentor case. It reads the uploaded
				documents, flags discrepancies, and compares declared details with an
				authorized registrar export when one is supplied. A reviewer records the
				decision.
			</p>
			<nav aria-label="Verification queues">
				<a href="#student-review">
					Student reviews
					{students === undefined ? "" : ` · ${students} pending`}
				</a>
				<a href="#mentor-review">
					Mentor reviews{mentors === undefined ? "" : ` · ${mentors} pending`}
				</a>
			</nav>
		</section>
	);
}
