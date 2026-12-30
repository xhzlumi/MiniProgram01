import { Province } from '../types/citywalk'

/**
 * 全国地区数据 —— 成员 B 阶段一（R1–R3）代表省份样本。
 *
 * 覆盖 7 个省级行政区，用来跑通并验证四类省级结构、六类地级结构：
 * - 省：四川省、浙江省；
 * - 直辖市：北京市、上海市（各只含一个城市项，城市 id 与省级 id 相同，页面可跳过城市选择）；
 * - 自治区：内蒙古自治区（含 9 个地级市 + 3 个盟）、新疆维吾尔自治区（含 4 个地级市 + 5 个地区 + 5 个自治州）；
 * - 特别行政区：香港特别行政区（结构预留，暂未配置地点数据）。
 *
 * 说明：
 * 1. 本阶段只建立“地区”静态数据，不新增/迁移任何地点，不改动旧 12 个地点与既有页面；
 * 2. 其余省级行政区将在阶段二 R2 按同一结构补齐为 34 个省级行政区；
 * 3. 城市 id 全国唯一：省/自治区为 `${provinceId}-${拼音}`，直辖市/特别行政区与省级 id 相同；
 * 4. name 为短名，与后续 Spot.city 对应；fullName 为官方全称；页面按 kind 展示行政级别后缀。
 */
export const provinces: Province[] = [
  {
    id: 'sichuan',
    name: '四川省',
    shortName: '四川',
    type: 'province',
    region: '西南',
    hot: true,
    order: 1,
    cities: [
      { id: 'sichuan-chengdu', name: '成都', fullName: '成都市', provinceId: 'sichuan', kind: 'prefectureCity', hot: true, order: 1 },
      { id: 'sichuan-zigong', name: '自贡', fullName: '自贡市', provinceId: 'sichuan', kind: 'prefectureCity', order: 2 },
      { id: 'sichuan-panzhihua', name: '攀枝花', fullName: '攀枝花市', provinceId: 'sichuan', kind: 'prefectureCity', order: 3 },
      { id: 'sichuan-luzhou', name: '泸州', fullName: '泸州市', provinceId: 'sichuan', kind: 'prefectureCity', order: 4 },
      { id: 'sichuan-deyang', name: '德阳', fullName: '德阳市', provinceId: 'sichuan', kind: 'prefectureCity', order: 5 },
      { id: 'sichuan-mianyang', name: '绵阳', fullName: '绵阳市', provinceId: 'sichuan', kind: 'prefectureCity', order: 6 },
      { id: 'sichuan-guangyuan', name: '广元', fullName: '广元市', provinceId: 'sichuan', kind: 'prefectureCity', order: 7 },
      { id: 'sichuan-suining', name: '遂宁', fullName: '遂宁市', provinceId: 'sichuan', kind: 'prefectureCity', order: 8 },
      { id: 'sichuan-neijiang', name: '内江', fullName: '内江市', provinceId: 'sichuan', kind: 'prefectureCity', order: 9 },
      { id: 'sichuan-leshan', name: '乐山', fullName: '乐山市', provinceId: 'sichuan', kind: 'prefectureCity', order: 10 },
      { id: 'sichuan-nanchong', name: '南充', fullName: '南充市', provinceId: 'sichuan', kind: 'prefectureCity', order: 11 },
      { id: 'sichuan-meishan', name: '眉山', fullName: '眉山市', provinceId: 'sichuan', kind: 'prefectureCity', order: 12 },
      { id: 'sichuan-yibin', name: '宜宾', fullName: '宜宾市', provinceId: 'sichuan', kind: 'prefectureCity', order: 13 },
      { id: 'sichuan-guangan', name: '广安', fullName: '广安市', provinceId: 'sichuan', kind: 'prefectureCity', order: 14 },
      { id: 'sichuan-dazhou', name: '达州', fullName: '达州市', provinceId: 'sichuan', kind: 'prefectureCity', order: 15 },
      { id: 'sichuan-yaan', name: '雅安', fullName: '雅安市', provinceId: 'sichuan', kind: 'prefectureCity', order: 16 },
      { id: 'sichuan-bazhong', name: '巴中', fullName: '巴中市', provinceId: 'sichuan', kind: 'prefectureCity', order: 17 },
      { id: 'sichuan-ziyang', name: '资阳', fullName: '资阳市', provinceId: 'sichuan', kind: 'prefectureCity', order: 18 },
      { id: 'sichuan-aba', name: '阿坝', fullName: '阿坝藏族羌族自治州', provinceId: 'sichuan', kind: 'autonomousPrefecture', order: 19 },
      { id: 'sichuan-ganzi', name: '甘孜', fullName: '甘孜藏族自治州', provinceId: 'sichuan', kind: 'autonomousPrefecture', order: 20 },
      { id: 'sichuan-liangshan', name: '凉山', fullName: '凉山彝族自治州', provinceId: 'sichuan', kind: 'autonomousPrefecture', order: 21 },
    ],
  },
  {
    id: 'zhejiang',
    name: '浙江省',
    shortName: '浙江',
    type: 'province',
    region: '华东',
    hot: true,
    order: 2,
    cities: [
      { id: 'zhejiang-hangzhou', name: '杭州', fullName: '杭州市', provinceId: 'zhejiang', kind: 'prefectureCity', hot: true, order: 1 },
      { id: 'zhejiang-ningbo', name: '宁波', fullName: '宁波市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 2 },
      { id: 'zhejiang-wenzhou', name: '温州', fullName: '温州市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 3 },
      { id: 'zhejiang-jiaxing', name: '嘉兴', fullName: '嘉兴市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 4 },
      { id: 'zhejiang-huzhou', name: '湖州', fullName: '湖州市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 5 },
      { id: 'zhejiang-shaoxing', name: '绍兴', fullName: '绍兴市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 6 },
      { id: 'zhejiang-jinhua', name: '金华', fullName: '金华市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 7 },
      { id: 'zhejiang-quzhou', name: '衢州', fullName: '衢州市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 8 },
      { id: 'zhejiang-zhoushan', name: '舟山', fullName: '舟山市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 9 },
      { id: 'zhejiang-taizhou', name: '台州', fullName: '台州市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 10 },
      { id: 'zhejiang-lishui', name: '丽水', fullName: '丽水市', provinceId: 'zhejiang', kind: 'prefectureCity', order: 11 },
    ],
  },
  {
    id: 'beijing',
    name: '北京市',
    shortName: '北京',
    type: 'municipality',
    region: '华北',
    hot: true,
    order: 3,
    cities: [
      { id: 'beijing', name: '北京', fullName: '北京市', provinceId: 'beijing', kind: 'municipality', hot: true, order: 1 },
    ],
  },
  {
    id: 'shanghai',
    name: '上海市',
    shortName: '上海',
    type: 'municipality',
    region: '华东',
    hot: true,
    order: 4,
    cities: [
      { id: 'shanghai', name: '上海', fullName: '上海市', provinceId: 'shanghai', kind: 'municipality', hot: true, order: 1 },
    ],
  },
  {
    id: 'neimenggu',
    name: '内蒙古自治区',
    shortName: '内蒙古',
    type: 'autonomousRegion',
    region: '华北',
    order: 5,
    cities: [
      { id: 'neimenggu-huhehaote', name: '呼和浩特', fullName: '呼和浩特市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 1 },
      { id: 'neimenggu-baotou', name: '包头', fullName: '包头市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 2 },
      { id: 'neimenggu-wuhai', name: '乌海', fullName: '乌海市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 3 },
      { id: 'neimenggu-chifeng', name: '赤峰', fullName: '赤峰市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 4 },
      { id: 'neimenggu-tongliao', name: '通辽', fullName: '通辽市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 5 },
      { id: 'neimenggu-eerduosi', name: '鄂尔多斯', fullName: '鄂尔多斯市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 6 },
      { id: 'neimenggu-hulunbeier', name: '呼伦贝尔', fullName: '呼伦贝尔市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 7 },
      { id: 'neimenggu-bayannaoer', name: '巴彦淖尔', fullName: '巴彦淖尔市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 8 },
      { id: 'neimenggu-wulanchabu', name: '乌兰察布', fullName: '乌兰察布市', provinceId: 'neimenggu', kind: 'prefectureCity', order: 9 },
      { id: 'neimenggu-xingan', name: '兴安', fullName: '兴安盟', provinceId: 'neimenggu', kind: 'league', order: 10 },
      { id: 'neimenggu-xilinguole', name: '锡林郭勒', fullName: '锡林郭勒盟', provinceId: 'neimenggu', kind: 'league', order: 11 },
      { id: 'neimenggu-alashan', name: '阿拉善', fullName: '阿拉善盟', provinceId: 'neimenggu', kind: 'league', order: 12 },
    ],
  },
  {
    id: 'xinjiang',
    name: '新疆维吾尔自治区',
    shortName: '新疆',
    type: 'autonomousRegion',
    region: '西北',
    order: 6,
    cities: [
      { id: 'xinjiang-wulumuqi', name: '乌鲁木齐', fullName: '乌鲁木齐市', provinceId: 'xinjiang', kind: 'prefectureCity', order: 1 },
      { id: 'xinjiang-kelamayi', name: '克拉玛依', fullName: '克拉玛依市', provinceId: 'xinjiang', kind: 'prefectureCity', order: 2 },
      { id: 'xinjiang-tulufan', name: '吐鲁番', fullName: '吐鲁番市', provinceId: 'xinjiang', kind: 'prefectureCity', order: 3 },
      { id: 'xinjiang-hami', name: '哈密', fullName: '哈密市', provinceId: 'xinjiang', kind: 'prefectureCity', order: 4 },
      { id: 'xinjiang-akesu', name: '阿克苏', fullName: '阿克苏地区', provinceId: 'xinjiang', kind: 'prefecture', order: 5 },
      { id: 'xinjiang-kashi', name: '喀什', fullName: '喀什地区', provinceId: 'xinjiang', kind: 'prefecture', order: 6 },
      { id: 'xinjiang-hetian', name: '和田', fullName: '和田地区', provinceId: 'xinjiang', kind: 'prefecture', order: 7 },
      { id: 'xinjiang-tacheng', name: '塔城', fullName: '塔城地区', provinceId: 'xinjiang', kind: 'prefecture', order: 8 },
      { id: 'xinjiang-aletai', name: '阿勒泰', fullName: '阿勒泰地区', provinceId: 'xinjiang', kind: 'prefecture', order: 9 },
      { id: 'xinjiang-changji', name: '昌吉', fullName: '昌吉回族自治州', provinceId: 'xinjiang', kind: 'autonomousPrefecture', order: 10 },
      { id: 'xinjiang-boertala', name: '博尔塔拉', fullName: '博尔塔拉蒙古自治州', provinceId: 'xinjiang', kind: 'autonomousPrefecture', order: 11 },
      { id: 'xinjiang-bayinguoleng', name: '巴音郭楞', fullName: '巴音郭楞蒙古自治州', provinceId: 'xinjiang', kind: 'autonomousPrefecture', order: 12 },
      { id: 'xinjiang-kezilesu', name: '克孜勒苏', fullName: '克孜勒苏柯尔克孜自治州', provinceId: 'xinjiang', kind: 'autonomousPrefecture', order: 13 },
      { id: 'xinjiang-yili', name: '伊犁', fullName: '伊犁哈萨克自治州', provinceId: 'xinjiang', kind: 'autonomousPrefecture', order: 14 },
    ],
  },
  {
    id: 'hongkong',
    name: '香港特别行政区',
    shortName: '香港',
    type: 'specialAdministrativeRegion',
    region: '港澳台',
    hot: true,
    order: 7,
    cities: [
      { id: 'hongkong', name: '香港', fullName: '香港特别行政区', provinceId: 'hongkong', kind: 'specialAdministrativeRegion', hot: true, order: 1 },
    ],
  },
]
