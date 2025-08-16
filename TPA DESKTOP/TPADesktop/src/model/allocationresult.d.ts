interface AllocationResult {
    mapped_students: string[];
    unmapped_students: Array<{ nim: string; name: string; reason: string }>;
  }
