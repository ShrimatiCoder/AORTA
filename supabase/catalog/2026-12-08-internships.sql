insert into public.opportunities
(provider, provider_listing_id, title, organization, country_code, location, is_remote,
 opportunity_type, compensation_text, compensation_status, application_deadline, description,
 source_name, source_url, application_url, verified_at)
values
('institutional', 'iith-maestro-2027', 'MAEstro 2027 undergraduate research internship', 'IIT Hyderabad', 'IN', 'Sangareddy, Telangana', false,
 'Internship', '₹7,000 per month', 'paid', '2026-12-10', 'Semester-long residential research in mechanical and aerospace engineering beginning 18 January 2027. Applicants must be final-year students at another institution, in an eligible engineering discipline, and in the top 20% of their programme. Hostel and mess charges are payable by the intern.',
 'IIT Hyderabad', 'https://mae.iith.ac.in/maestro.html', 'https://forms.gle/iJF8dD6wd1fhRjCJ6', '2026-12-08'),
('institutional', 'nitkkr-isea-39-2026', 'ISEA Phase III cybersecurity research internship', 'NIT Kurukshetra', 'IN', 'Kurukshetra, Haryana', false,
 'Internship', '₹20,000 consolidated', 'paid', '2026-12-10', 'Up to five on-campus internships in information security lasting two to six months. The notice specifies eligible computing degrees, semesters and grades. Python, Java, Linux and security simulation experience are desirable.',
 'NIT Kurukshetra', 'https://nitkkr.ac.in/wp-content/uploads/2026/11/Advt.No_.39.2026-Internship_updated-link-1.pdf', 'https://forms.gle/DjkET11eEyhD2Pfz9', '2026-12-08'),
('institutional', 'niti-intern-2026-12', 'NITI Aayog policy internship · December application window', 'NITI Aayog', 'IN', 'New Delhi', false,
 'Internship', null, 'unknown', '2026-12-10', 'Apply to intern with NITI Aayog across policy sectors. This listing covers the December application window. Applications are accepted from the first through the tenth of the month.',
 'NITI Aayog', 'https://www.niti.gov.in/work-niti/opportunities', 'https://workforindia.niti.gov.in/intern/InternshipEntry/homepage.aspx', '2026-12-08'),
('institutional', 'nicsi-winter-2026', 'Winter internship in digital governance', 'National Informatics Centre Services Incorporated (NICSI)', 'IN', 'New Delhi', false,
 'Internship', 'Paid internship', 'paid', '2026-12-20', 'Six-month government technology internship running January through June 2027. The winter intake has 30 places. The official portal lists the available domains and required application documents.',
 'NICSI · LinkedIn', 'https://nicsi.nic.in/nicsi/internship/', 'https://nicsi.nic.in/nicsi/internship/apply/', '2026-12-08')
on conflict (provider, provider_listing_id) do update set
 title=excluded.title, organization=excluded.organization, location=excluded.location,
 compensation_text=excluded.compensation_text, compensation_status=excluded.compensation_status,
 application_deadline=excluded.application_deadline, description=excluded.description,
 source_name=excluded.source_name, source_url=excluded.source_url, application_url=excluded.application_url,
 verified_at=excluded.verified_at;
