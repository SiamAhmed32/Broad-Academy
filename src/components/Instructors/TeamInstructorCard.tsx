import Image from "next/image";

import type { TeamMember } from "@/lib/instructors/types";

const TeamInstructorCard = ({ member }: { member: TeamMember }) => {
  return (
    <div className="rounded-2xl bg-white p-4 text-center shadow-md shadow-navy/5 ring-1 ring-navy/5">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-heroBg">
        <Image
          src={member.avatarUrl}
          alt={member.fullName}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className="object-cover"
        />
      </div>

      <h3 className="mt-4 text-base font-semibold text-navy">{member.fullName}</h3>

      <p className="mt-1 text-sm text-navy/75">{member.title || member.specialty}</p>
    </div>
  );
};

export default TeamInstructorCard;
