import Image from "next/image";

import type { TeamMember } from "@/lib/instructors/types";

const TeamMentorCard = ({ member }: { member: TeamMember }) => {
  return (
    <div className="rounded-2xl bg-white p-5 text-center shadow-md shadow-navy/5 ring-1 ring-navy/5">
      <div className="relative mx-auto h-24 w-24 overflow-hidden rounded-full bg-heroBg">
        <Image
          src={member.avatarUrl}
          alt={member.fullName}
          fill
          sizes="96px"
          className="object-cover"
        />
      </div>

      <h3 className="mt-4 text-base font-semibold text-navy">{member.fullName}</h3>
      {member.institution && (
        <p className="mt-1 text-sm text-navy/75">{member.institution}</p>
      )}
      <p className="mt-2 text-sm font-medium text-accent">
        {member.subjects.length ? member.subjects.join(", ") : member.specialty}
      </p>
    </div>
  );
};

export default TeamMentorCard;
