import { BrandLoader } from "@/components/Brand";
import { Layout } from "@/components/Layout";

export default function CourseDetailsLoading() {
  return (
    <Layout>
      <BrandLoader variant="page" label="Loading course" />
    </Layout>
  );
}
