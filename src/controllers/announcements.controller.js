import prisma from '../../prisma/client.js'

export const getAnnouncements = async (req, res, next) => {
  try {
    const page = Number(req.query.page) || 1
    const perPage = 10
    const search = req.query.search
    const sort = req.query.sort

    const where = {}
    if (search) {
      const searchLower = search.toLowerCase()
      const searchUpper = search.toUpperCase()
      const searchCapitalized = search.charAt(0).toUpperCase() + search.slice(1).toLowerCase()

      where.OR = [
        { title: { contains: search } },
        { title: { contains: searchLower } },
        { title: { contains: searchUpper } },
        { title: { contains: searchCapitalized } },
      ]
    }

    const orderBy = {
      createdAt: sort === 'oldest' ? 'asc' : 'desc',
    }

    const [data, total] = await Promise.all([
      prisma.announcement.findMany({
        where,
        orderBy,
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      prisma.announcement.count({ where }),
    ])

    const totalPages = Math.ceil(total / perPage)

    res.json({
      data,
      pagination: {
        total,
        page,
        totalPages,
        perPage,
      },
    })
  } catch (error) {
    next(error)
  }
}

export const getAnnouncementById = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const announcement = await prisma.announcement.findUniqueOrThrow({
      where: { id },
    })
    res.json(announcement)
  } catch (error) {
    next(error)
  }
}

export const createAnnouncement = async (req, res, next) => {
  try {
    const announcement = await prisma.announcement.create({
      data: {
        ...req.body,
        userId: req.user.id,
      },
    })
    res.status(201).json(announcement)
  } catch (error) {
    next(error)
  }
}

export const updateAnnouncement = async (req, res, next) => {
  try {
    const id = Number(req.params.id)

    // Перевірка існування оголошення
    const announcement = await prisma.announcement.findUnique({
      where: { id },
    })

    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found' })
    }

    // Перевірка прав власності (ownership)
    if (announcement.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' })
    }

    const updated = await prisma.announcement.update({
      where: { id },
      data: req.body,
    })
    res.json(updated)
  } catch (error) {
    next(error)
  }
}

export const deleteAnnouncement = async (req, res, next) => {
  try {
    const id = Number(req.params.id)

    // Перевірка існування оголошення
    const announcement = await prisma.announcement.findUnique({
      where: { id },
    })

    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found' })
    }

    // Перевірка прав власності (ownership)
    if (announcement.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' })
    }

    await prisma.announcement.delete({
      where: { id },
    })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}
