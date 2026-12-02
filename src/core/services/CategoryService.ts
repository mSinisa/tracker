import { createCategory, type Category } from '../domain/category'
import { freeId } from '../domain/id'
import type { ForManagingCategories, NewCategory } from '../ports/in'
import type { ForStoringCategories, ForStoringEntries } from '../ports/out'

/** Implements the use cases behind the categories screen in Settings. */
export class CategoryService implements ForManagingCategories {
  constructor(
    private readonly categories: ForStoringCategories,
    private readonly entries: ForStoringEntries,
  ) {}

  listCategories(): Promise<Category[]> {
    return this.categories.list()
  }

  async addCategory(input: NewCategory): Promise<Category> {
    const taken = new Set((await this.categories.list()).map((c) => c.id))
    const id = freeId(input.name, taken)
    const category = createCategory({ id, ...input })
    await this.categories.save(category)
    return category
  }

  async editCategory(category: Category): Promise<Category> {
    if (!(await this.categories.get(category.id))) {
      throw new Error(`Unknown category: ${category.id}`)
    }
    const valid = createCategory(category)
    await this.categories.save(valid)
    return valid
  }

  async deleteCategory(categoryId: string): Promise<void> {
    // Entries first: if this fails halfway, the category still exists and can be deleted again.
    await this.entries.removeAllFor(categoryId)
    await this.categories.remove(categoryId)
  }
}
