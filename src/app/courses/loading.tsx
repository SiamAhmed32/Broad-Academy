import { BrandLoader } from "@/components/Brand";
import { Layout } from "@/components/Layout";

export default function CoursesLoading() {
  return (
    <Layout>
      <BrandLoader variant="page" label="Loading courses" />
    </Layout>
  );
}
