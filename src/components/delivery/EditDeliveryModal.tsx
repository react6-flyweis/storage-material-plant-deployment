/* eslint-disable react-refresh/only-export-components */
import React, { useEffect, useState } from "react";
import { useForm, Controller, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { MapPin, Users } from "lucide-react";
import Modal from "../Modal";
import Button from "../common_component/Button";
import CardHeader from "../common_component/CardHeader";
import LocationSelector from "../common_component/LocationSelector";
import { useUpdateDeliveryDetailsMutation, type ProjectDeliveryResponse } from "@/redux/api/deliveriesApi";
import DeliveryStaffFields, {
  buildDeliveryStaffPayload,
  deliveryStaffShape,
  getDeliveryStaffFormValues,
} from "./DeliveryStaffFields";

/**
 * Same fields as Admin → Plant: locations plus delivery staff & reminders.
 * Load, timing and coordination fields are no longer edited here.
 */
export const freightFormSchema = z.object({
  pickupLocation: z.string().trim().min(1, "Pickup location is required"),
  deliveryLocation: z.string().trim().min(1, "Delivery location is required"),
  ...deliveryStaffShape,
});

export type FreightFormValues = z.infer<typeof freightFormSchema>;

interface EditDeliveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  deliveryId: string;
  delivery: ProjectDeliveryResponse["delivery"];
  onSaveSuccess: () => void;
}

const EditDeliveryModal: React.FC<EditDeliveryModalProps> = ({
  isOpen,
  onClose,
  deliveryId,
  delivery,
  onSaveSuccess,
}) => {
  const [updateDeliveryDetails, { isLoading }] = useUpdateDeliveryDetailsMutation();
  const [errorMsg, setErrorMsg] = useState("");

  const methods = useForm<FreightFormValues>({
    resolver: zodResolver(freightFormSchema),
    defaultValues: {
      pickupLocation: "",
      deliveryLocation: "",
      ...getDeliveryStaffFormValues(),
    },
  });
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = methods;

  useEffect(() => {
    if (isOpen && delivery) {
      reset({
        pickupLocation:
          delivery.formDetails?.pickupLocation ||
          delivery.formDetails?.pickupLocationData?.address ||
          delivery.deliverySchedule?.pickupAddress ||
          "",
        deliveryLocation:
          delivery.formDetails?.deliveryLocation ||
          delivery.formDetails?.deliveryLocationData?.address ||
          delivery.deliverySchedule?.dropoffAddress ||
          "",
        ...getDeliveryStaffFormValues(delivery),
      });
      setTimeout(() => setErrorMsg(""), 0);
    }
  }, [isOpen, delivery, reset]);

  if (!isOpen) return null;

  const handleSave = async (values: FreightFormValues) => {
    setErrorMsg("");
    try {
      // Send only what this form edits. Re-sending load/bid fields (weight,
      // dimensions, bidDeadline, ...) is rejected once a carrier is selected.
      await updateDeliveryDetails({
        deliveryId,
        body: {
          pickupLocation: values.pickupLocation,
          pickupLocationData: {
            address: values.pickupLocation,
            coordinates: delivery?.formDetails?.pickupLocationData?.coordinates || { lat: 0, lng: 0 },
          },
          deliveryLocation: values.deliveryLocation,
          deliveryLocationData: {
            address: values.deliveryLocation,
            coordinates: delivery?.formDetails?.deliveryLocationData?.coordinates || { lat: 0, lng: 0 },
          },
          ...buildDeliveryStaffPayload(values),
        },
      }).unwrap();

      onSaveSuccess();
      onClose();
    } catch (err: unknown) {
      console.error(err);
      const apiError = err as { data?: { message?: string } };
      setErrorMsg(apiError?.data?.message || "Failed to update delivery details. Please try again.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} hideHeader width="max-w-[700px]">
      <FormProvider {...methods}>
        <div className="space-y-6 font-inter">
          {/* Header */}
          <div className="flex justify-between items-center border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-xl font-semibold text-[#212B36]">Edit Delivery</h2>
              <p className="text-sm text-[#637381]">
                Update locations, delivery staff and reminders for delivery #{delivery?.deliveryNumber || deliveryId}
              </p>
            </div>
          </div>

          <div className="space-y-8">
            {/* Locations Card */}
            <div className="bg-white rounded-[20px] border border-gray-100 shadow-sm p-4 md:p-6 space-y-6">
              <CardHeader
                icon={<MapPin size={22} />}
                title="Locations"
                subtitle="Pickup and delivery addresses"
                iconBgColor="bg-[#E8F1FF]"
                iconColor="text-[#1E51A4]"
              />

              <div className="space-y-6">
                <Controller
                  control={control}
                  name="pickupLocation"
                  render={({ field }) => (
                    <LocationSelector
                      {...field}
                      label="Pickup Location"
                      placeholder="e.g., Steel Mill, Pittsburgh, PA"
                      required
                      error={errors.pickupLocation?.message as string}
                      iconColor="text-[#22C55E]"
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="deliveryLocation"
                  render={({ field }) => (
                    <LocationSelector
                      {...field}
                      label="Delivery Location"
                      placeholder="e.g., Construction Site, Austin, TX"
                      required
                      error={errors.deliveryLocation?.message as string}
                      iconColor="text-[#EF4444]"
                    />
                  )}
                />
              </div>
            </div>

            {/* Delivery Staff & Reminders Card */}
            <div className="bg-white rounded-[20px] border border-gray-100 shadow-sm p-4 md:p-6 space-y-6">
              <CardHeader
                icon={<Users size={22} />}
                title="Delivery Staff & Reminders"
                subtitle="Who gets reminded before this delivery, and when"
                iconBgColor="bg-[#F3E5F5]"
                iconColor="text-[#9C27B0]"
              />
              <DeliveryStaffFields />
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end items-center gap-3 pt-4 border-t border-gray-100">
            <Button variant="white" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button variant="greenFilled" onClick={handleSubmit(handleSave)} disabled={isLoading}>
              {isLoading ? "Saving Changes..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </FormProvider>
    </Modal>
  );
};

export default EditDeliveryModal;
