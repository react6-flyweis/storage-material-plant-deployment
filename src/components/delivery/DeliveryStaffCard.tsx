import { BellRing, Mail, Phone } from "lucide-react";
import type { DeliveryStaffContact, StaffReminder } from "@/redux/api/deliveriesApi";
import { describeStaffReminder } from "./deliveryStaff.utils";

const StaffContactRow = ({ role, contact }: { role: string; contact?: DeliveryStaffContact | null }) => {
  const hasContact = Boolean(contact?.name || contact?.phone || contact?.email);
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium uppercase tracking-wide text-[#6A7282]">{role}</p>
      {hasContact ? (
        <>
          <p className="font-semibold text-[#212B36] text-sm">{contact?.name || "-"}</p>
          <div className="flex items-center gap-2 text-[#6A7282] text-sm">
            <Phone size={14} className="shrink-0" />
            <span>{contact?.phone || "-"}</span>
          </div>
          <div className="flex items-center gap-2 text-[#6A7282] text-sm min-w-0">
            <Mail size={14} className="shrink-0" />
            <span className="truncate">{contact?.email || "-"}</span>
          </div>
        </>
      ) : (
        <p className="text-sm text-[#6A7282]">Not assigned</p>
      )}
    </div>
  );
};

interface DeliveryStaffCardProps {
  projectManager?: DeliveryStaffContact | null;
  installer?: DeliveryStaffContact | null;
  staffReminder?: StaffReminder | null;
}

/** Project manager, installer and their reminder schedule for one delivery. */
const DeliveryStaffCard = ({ projectManager, installer, staffReminder }: DeliveryStaffCardProps) => (
  <div className="bg-white border border-gray-100 rounded-[14px] p-5 shadow-xs space-y-4">
    <h2 className="text-base font-semibold text-[#212B36]">Delivery Staff</h2>
    <StaffContactRow role="Project Manager" contact={projectManager} />
    <div className="border-t border-gray-100" />
    <StaffContactRow role="Installer" contact={installer} />
    <div className="flex items-start gap-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#4A5565]">
      <BellRing size={14} className="shrink-0 mt-0.5 text-[#1E51A4]" />
      <span>{describeStaffReminder(staffReminder)}</span>
    </div>
  </div>
);

export default DeliveryStaffCard;
