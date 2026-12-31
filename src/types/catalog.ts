export type CatalogEntry = {
  name: string;
  slug: string;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CatalogEntryDto = Omit<CatalogEntry, "createdAt" | "updatedAt"> & { id: string };

export type CatalogName = "categories" | "cuisines";
