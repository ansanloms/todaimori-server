許可の種類。`POST /approvals/{id}/answer` の `answer` の値のうち、許可にあたる 2 つで、`allow` は今回だけの許可、`allowAlways` は規則を覚える許可である。拒否の `deny` は `approval.rejected` の側に流れるので持たない。
