import AdminQuizTabs from "@/components/admin/AdminQuizTabs";
import NewsletterQuizForm from "@/components/admin/NewsletterQuizForm";

export default function NewNewsletterQuizPage() {
    return (
        <div>
            <AdminQuizTabs active="newsletter" />
            <NewsletterQuizForm />
        </div>
    );
}
