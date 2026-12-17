// The 10 career roles. Skill names must match ai-service/asv_ai/taxonomy.py (ROLE_SKILLS and SKILL_ALIASES)
// and every skill here must have questions in seed/questions.js. tests/services.test.js checks all of this.
module.exports = [
  { name: 'Full Stack Developer', description: 'Builds both the user interface and the server side of web applications.', skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'Express.js', 'MongoDB', 'Git'] },
  { name: 'AI/ML Engineer', description: 'Builds machine learning, deep learning and NLP solutions.', skills: ['Python', 'Data Analysis', 'Machine Learning', 'Deep Learning', 'NLP', 'Git'] },
  { name: 'Data Analytics', description: 'Turns data into insights with SQL, spreadsheets and dashboards.', skills: ['Python', 'SQL', 'Excel', 'Power BI', 'Tableau', 'Data Analysis', 'Statistics'] },
  { name: 'Software Development', description: 'Designs and builds general-purpose software.', skills: ['Java', 'Python', 'Data Structures', 'OOP', 'SQL', 'REST API', 'Git'] },
  { name: 'Software Testing', description: 'Verifies software quality with manual and automated tests.', skills: ['Manual Testing', 'Test Automation', 'Selenium', 'Postman', 'JIRA', 'SQL', 'Java'] },
  { name: 'Cloud Computing', description: 'Deploys and runs applications on cloud platforms.', skills: ['AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'Linux', 'CI/CD'] },
  { name: 'Cyber Security', description: 'Protects systems and networks and finds security weaknesses.', skills: ['Linux', 'Networking', 'Cryptography', 'Penetration Testing', 'Wireshark', 'OWASP', 'Python'] },
  { name: 'Front End Development', description: 'Builds responsive user interfaces for the web.', skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'] },
  { name: 'Python Developer', description: 'Builds applications and APIs in Python.', skills: ['Python', 'Flask', 'Django', 'SQL', 'REST API', 'Git'] },
  { name: 'Java Developer', description: 'Builds enterprise applications with Java and Spring.', skills: ['Java', 'Spring Boot', 'Hibernate', 'SQL', 'REST API', 'Git'] },
];
