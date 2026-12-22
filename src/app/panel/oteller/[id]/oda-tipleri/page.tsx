import { ActionForm } from "@/components/action-form";
import { HotelHeader } from "@/components/admin/hotel-header";
import { Badge, Card, Empty, Field } from "@/components/ui";
import { createRoomType, setRoomTypeActive, updateRoomType } from "@/lib/actions/admin";
import { api, load } from "@/lib/api/client";
import { MAX_GUESTS } from "@/lib/format";

export const metadata = { title: "Oda tipleri" };

export default async function RoomTypesAdmin({ params }: PageProps<"/panel/oteller/[id]/oda-tipleri">) {
  const { id } = await params;
  const client = await api();
  const [{ header }, types, amenities] = await Promise.all([
    HotelHeader({ hotelId: id, active: "oda-tipleri" }),
    load(client.GET("/api/v1/admin/hotels/{id}/room-types", { params: { path: { id } } })),
    load(client.GET("/api/v1/admin/amenities")),
  ]);

  const amenityBoxes = (selected: string[]) => (
    <fieldset>
      <legend className="field-label mb-1 text-sm">Özellikler</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {amenities.map((a) => (
          <label key={a.id} className="flex items-center gap-1">
            <input type="checkbox" name="amenityIds" value={a.id} defaultChecked={selected.includes(a.name)} /> {a.name}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="space-y-6">
      {header}
      {types.length === 0 && <Empty>Henüz oda tipi yok.</Empty>}
      {types.map((t) => (
        <Card key={t.id}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              {t.name} {!t.active && <Badge tone="error">Satışta değil</Badge>}
            </h2>
            <ActionForm
              action={setRoomTypeActive.bind(null, t.id, !t.active)}
              submitLabel={t.active ? "Satıştan kaldır" : "Satışa aç"}
              variant="secondary"
              confirm={
                t.active
                  ? {
                      title: `${t.name} satıştan kaldırılsın mı?`,
                      message: "Bu tipteki odalar aramalarda görünmez; mevcut rezervasyonlar sürer.",
                      tone: "danger",
                    }
                  : { title: `${t.name} satışa açılsın mı?` }
              }
            />
          </div>
          <ActionForm
            action={updateRoomType.bind(null, t.id)}
            schema="roomType"
            submitLabel="Kaydet"
            variant="secondary"
            confirm={{
              title: `${t.name} güncellensin mi?`,
              message: "Fiyat değişikliği yalnızca yeni rezervasyonları etkiler.",
            }}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Ad" name="name" defaultValue={t.name} required />
              <Field label="Gecelik taban fiyat (TL)" name="basePrice" defaultValue={t.basePrice} required inputMode="decimal" />
              <Field label="Kapasite" name="capacity" type="number" min={1} max={MAX_GUESTS} defaultValue={t.capacity} required />
            </div>
            <label className="field">
              <span className="field-label">Açıklama</span>
              <textarea name="description" defaultValue={t.description ?? ""} rows={2} maxLength={2000} className="input" />
            </label>
            {amenityBoxes(t.amenities)}
          </ActionForm>
        </Card>
      ))}
      <Card title="Yeni oda tipi">
        <ActionForm action={createRoomType.bind(null, id)} schema="roomType" submitLabel="Ekle" resetOnSuccess testId="room-type-form">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Ad" name="name" required />
            <Field label="Gecelik taban fiyat (TL)" name="basePrice" required inputMode="decimal" placeholder="ör. 1500.00" />
            <Field label="Kapasite" name="capacity" type="number" min={1} max={MAX_GUESTS} defaultValue={2} required />
          </div>
          <label className="field">
            <span className="field-label">Açıklama</span>
            <textarea name="description" rows={2} maxLength={2000} className="input" />
          </label>
          {amenityBoxes([])}
        </ActionForm>
      </Card>
    </div>
  );
}
