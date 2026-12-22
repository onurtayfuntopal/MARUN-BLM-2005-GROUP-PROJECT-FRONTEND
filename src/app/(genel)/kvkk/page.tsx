import { PageTitle } from "@/components/ui";

export const metadata = { title: "KVKK Aydınlatma Metni" };

export default function Kvkk() {
  return (
    <article className="mx-auto max-w-3xl space-y-5 text-sm leading-relaxed text-slate-700">
      <PageTitle title="KVKK Aydınlatma Metni" />
      <p>
        Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında, rezervasyon sürecinde işlenen kişisel
        verilerinize ilişkin bilgilendirme amacıyla hazırlanmıştır. Uygulama bir ders projesidir ve gerçek bir ticari
        faaliyet yürütmez.
      </p>
      <section>
        <h2 className="mb-1 text-base font-semibold text-ink">1. İşlenen veriler</h2>
        <p>
          Ad soyad, e-posta adresi, telefon numarası, konaklama tarihleri, kişi sayısı, rezervasyon ve ödeme kayıtları
          işlenir. Ödeme ekranında girilen kart bilgileri sunucuya gönderilmez ve saklanmaz.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold text-ink">2. İşleme amaçları</h2>
        <p>
          Rezervasyonun oluşturulması, yönetilmesi ve iptali; konaklama hizmetinin yürütülmesi; fiyatlandırma, raporlama
          ve hesap güvenliğinin sağlanması.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold text-ink">3. Hukuki sebep</h2>
        <p>Sözleşmenin kurulması ve ifası, hukuki yükümlülükler ve meşru menfaat.</p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold text-ink">4. Aktarım ve saklama</h2>
        <p>
          Veriler üçüncü kişilerle paylaşılmaz. Rezervasyon kayıtları, proje süresince ve değerlendirme sonuna kadar
          saklanır.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold text-ink">5. Haklarınız</h2>
        <p>
          KVKK madde 11 uyarınca verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme ve
          işlemeye itiraz etme haklarına sahipsiniz. Taleplerinizi proje ekibine iletebilirsiniz.
        </p>
      </section>
    </article>
  );
}
