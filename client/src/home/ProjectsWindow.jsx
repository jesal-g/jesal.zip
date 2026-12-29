import Window from "../desktop/Window";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { Heading } from "../ui/Title";

const ProjectsWindow = () => {
  const projects = [
    {
      title: "Stevens Institute of Technology",
      description: "B.S. Computer Science '24",
      more_info: "GPA: 3.86",
      link: null,
    },
    {
      title: "Morgan Stanley",
      description: "Software Engineering Intern (Summer 2024)",
      more_info: "C++, pcap++, Python, TCP/IP",
      link: null,
    },
    {
      title: "MIT Lincoln Laboratory",
      description: "Software Engineering Intern (Summer 2023)",
      more_info: "Python, Flask, Apache NiFi, JavaScript, XQuery",
      link: null,
    },
    {
      title: "Piggy Bank",
      description: "An educational app to help kids learn about online banking",
      more_info: "React, GraphQL, MongoDB, Clerk",
      link: "https://github.com/DhihanA/CS-554-Group-Final-Project",
      link_title: "View on GitHub",
    },
    {
      title: "TabCap",
      description: "A chrome extension to boost productivity and save RAM",
      more_info: "JavaScript, HTML, Chrome API",
      link: "https://chrome.google.com/webstore/detail/tabcap/leafbnlpfnmggafdpdlbegoecpmiphhn",
      link_title: "View on Chrome Web Store",
    },
  ];

  return (
    <Window id="resume" title="resume.pdf" tab="jesal.zip">
      <div className="h-full overflow-y-auto p-5 @sm/window:p-7">
      <div className="gap-10 @sm/window:columns-2">
        {projects.map((project) => (
          <div key={project.title} className="mb-6 break-inside-avoid">
            <Heading>{project.title}</Heading>
            <p className="font-sans text-gray-700">{project.description}</p>
            <p className="text-small text-gray-600">{project.more_info}</p>
            {project.link && <p className="text-sm"><Link href={project.link}>{project.link_title}</Link></p>}
          </div>
        ))}
        <Button href="/resume.pdf" download="Jesal_Gandhi_Resume.pdf">Download resume</Button>
      </div>
      </div>
    </Window>
  );
};

export default ProjectsWindow;
