import { BellRing, Mail, Phone, SquarePen, UserPlus } from "lucide-react";
import type { DeliveryStaffContact, StaffReminder } from "@/redux/api/deliveriesApi";
import { describeStaffReminder } from "./deliveryStaff.utils";

interface StaffContactRowProps {
  role: string;
  contact?: DeliveryStaffContact | null;
  /** Shows Assign / Change; leave out for a read-only card. */
  onAssign?: () => void;
}

const StaffContactRow = ({ role, contact, onAssign }: StaffContactRowProps) => {
  const hasContact = Boolean(contact?.name || contact?.phone || contact?.email);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-[#6A7282]">{role}</p>
        {hasContact && onAssign && (
          <button
            type="button"
            onClick={onAssign}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E51A4] hover:underline cursor-pointer"
          >
            <SquarePen size={12} /> Change
          </button>
        )}
      </div>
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
      ) : onAssign ? (
        <button
          type="button"
          onClick={onAssign}
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#B6C8E6] bg-[#F5F8FD] px-3 py-2 text-sm font-semibold text-[#1E51A4] hover:bg-[#E8F1FF] transition-colors cursor-pointer"
        >
          <UserPlus size={15} /> Assign {role.toLowerCase()}
        </button>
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
  /** Opens the assign dialog for that person; leave out for a read-only card. */
  onAssign?: (slot: "projectManager" | "installer") => void;
}

/** Project manager, installer and their reminder schedule for one delivery. */
const DeliveryStaffCard = ({ projectManager, installer, staffReminder, onAssign }: DeliveryStaffCardProps) => (
  <div className="bg-white border border-gray-100 rounded-[14px] p-5 shadow-xs space-y-4">
    <h2 className="text-base font-semibold text-[#212B36]">Delivery Staff</h2>
    <StaffContactRow
      role="Project Manager"
      contact={projectManager}
      onAssign={onAssign && (() => onAssign("projectManager"))}
    />
    <div className="border-t border-gray-100" />
    <StaffContactRow
      role="Installer"
      contact={installer}
      onAssign={onAssign && (() => onAssign("installer"))}
    />
    <div className="flex items-start gap-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#4A5565]">
      <BellRing size={14} className="shrink-0 mt-0.5 text-[#1E51A4]" />
      <span>{describeStaffReminder(staffReminder)}</span>
    </div>
  </div>
);

export default DeliveryStaffCard;
