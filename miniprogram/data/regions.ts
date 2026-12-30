import { City, CityKind, Province, ProvinceType, RegionGroup } from '../types/citywalk'

/**
 * 全国地区数据 —— 34 个省级行政区与地级行政区（成员 B · R2）。
 *
 * 数据范围与口径：
 * - 23 个省（含台湾省）、5 个自治区、4 个直辖市、2 个特别行政区，共 34 个省级行政区；
 * - 省 / 自治区下收录地级行政区：地级市、自治州、地区、盟；
 * - 省直辖县级行政单位（如河南济源、湖北仙桃/潜江/天门/神农架、海南五指山等）不属于地级层级，未收录；
 * - 台湾省仅收列台北、新北、桃园、台中、台南、高雄、基隆、新竹、嘉义 9 个市，作为结构预留，县未收录；
 * - 以公开行政区划资料整理，若后续有区划调整，以民政部最新公布为准；仅用于浏览分组，不用于地图边界绘制；
 * - 直辖市 / 特别行政区只含一个城市项，其 id 与省级 id 相同，页面可跳过城市选择层级；
 * - name 为短名（与后续 Spot.city 对应），fullName 为官方全称；
 * - 城市 id 全国唯一：省 / 自治区为 `${provinceId}-${拼音}`，直辖市 / 特别行政区与省级 id 相同。
 */

/** 热门省份简称名单：区域页热门分组与首页入口优先展示（只影响排序/推荐，不影响数据完整性） */
const HOT_PROVINCE_NAMES: string[] = [
  '北京', '上海', '江苏', '浙江', '福建', '山东', '广东', '广西',
  '海南', '重庆', '四川', '云南', '陕西', '湖南', '香港', '澳门', '台湾',
]

/** 热门城市短名名单：标记热门旅游城市，供 getHotCities() 使用；城市短名在全国地级项中唯一 */
const HOT_CITY_NAMES: string[] = [
  '北京', '上海', '杭州', '苏州', '南京', '厦门', '青岛', '广州', '深圳', '桂林',
  '三亚', '成都', '重庆', '西安', '长沙', '昆明', '大理', '香港', '澳门', '台北',
]

/**
 * 城市种子元组：
 * - 地级市写两项：[短名, 拼音]；
 * - 自治州 / 地区 / 盟写四项：[短名, 拼音, 类型, 官方全称]。
 */
type CitySeed = [name: string, pinyin: string, kind?: CityKind, fullName?: string]

/** 省级种子：省 / 自治区用 citySeeds 描述下级城市；直辖市与特别行政区无需 citySeeds */
interface ProvinceSeed {
  id: string
  name: string
  shortName: string
  type: ProvinceType
  region: RegionGroup
  citySeeds?: CitySeed[]
}

/**
 * 把一条城市种子展开为 City。
 * @param provinceId 所属省级行政区 id
 * @param seed 城市种子：[短名, 拼音, 可选类型, 可选官方全称]
 * @param order 省内顺序（从 1 开始）
 * @returns 补齐 id、fullName、kind、provinceId、order 与 hot 标记的城市项
 */
function buildCity(provinceId: string, seed: CitySeed, order: number): City {
  const [name, pinyin, kind, fullName] = seed
  const city: City = {
    id: `${provinceId}-${pinyin}`,
    name,
    fullName: fullName || `${name}市`,
    provinceId,
    kind: kind || 'prefectureCity',
    order,
  }
  if (HOT_CITY_NAMES.indexOf(name) !== -1) {
    city.hot = true
  }
  return city
}

/**
 * 把省级种子展开为 Province。
 * 直辖市与特别行政区自动生成唯一城市项（id 与省级 id 相同）；省 / 自治区逐项展开 citySeeds。
 * @param seed 省级种子
 * @param order 省级展示顺序（从 1 开始，按行政区划代码顺序）
 * @returns 补齐 cities、order 与 hot 标记的省级对象
 */
function buildProvince(seed: ProvinceSeed, order: number): Province {
  let cities: City[]
  if (seed.type === 'municipality' || seed.type === 'specialAdministrativeRegion') {
    const city: City = {
      id: seed.id,
      name: seed.shortName,
      fullName: seed.name,
      provinceId: seed.id,
      kind: seed.type,
      order: 1,
    }
    if (HOT_CITY_NAMES.indexOf(city.name) !== -1) {
      city.hot = true
    }
    cities = [city]
  } else {
    cities = (seed.citySeeds || []).map((citySeed, index) => buildCity(seed.id, citySeed, index + 1))
  }
  const province: Province = {
    id: seed.id,
    name: seed.name,
    shortName: seed.shortName,
    type: seed.type,
    region: seed.region,
    cities,
    order,
  }
  if (HOT_PROVINCE_NAMES.indexOf(seed.shortName) !== -1) {
    province.hot = true
  }
  return province
}

/** 省级种子数据：按行政区划代码顺序排列，构建时自动生成 1–34 的 order */
const PROVINCE_SEEDS: ProvinceSeed[] = [
  {
    id: 'beijing',
    name: '北京市',
    shortName: '北京',
    type: 'municipality',
    region: '华北',
  },
  {
    id: 'tianjin',
    name: '天津市',
    shortName: '天津',
    type: 'municipality',
    region: '华北',
  },
  {
    id: 'hebei',
    name: '河北省',
    shortName: '河北',
    type: 'province',
    region: '华北',
    citySeeds: [
      ['石家庄', 'shijiazhuang'],
      ['唐山', 'tangshan'],
      ['秦皇岛', 'qinhuangdao'],
      ['邯郸', 'handan'],
      ['邢台', 'xingtai'],
      ['保定', 'baoding'],
      ['张家口', 'zhangjiakou'],
      ['承德', 'chengde'],
      ['沧州', 'cangzhou'],
      ['廊坊', 'langfang'],
      ['衡水', 'hengshui'],
    ],
  },
  {
    id: 'shanxi',
    name: '山西省',
    shortName: '山西',
    type: 'province',
    region: '华北',
    citySeeds: [
      ['太原', 'taiyuan'],
      ['大同', 'datong'],
      ['阳泉', 'yangquan'],
      ['长治', 'changzhi'],
      ['晋城', 'jincheng'],
      ['朔州', 'shuozhou'],
      ['晋中', 'jinzhong'],
      ['运城', 'yuncheng'],
      ['忻州', 'xinzhou'],
      ['临汾', 'linfen'],
      ['吕梁', 'lvliang'],
    ],
  },
  {
    id: 'neimenggu',
    name: '内蒙古自治区',
    shortName: '内蒙古',
    type: 'autonomousRegion',
    region: '华北',
    citySeeds: [
      ['呼和浩特', 'huhehaote'],
      ['包头', 'baotou'],
      ['乌海', 'wuhai'],
      ['赤峰', 'chifeng'],
      ['通辽', 'tongliao'],
      ['鄂尔多斯', 'eerduosi'],
      ['呼伦贝尔', 'hulunbeier'],
      ['巴彦淖尔', 'bayannaoer'],
      ['乌兰察布', 'wulanchabu'],
      ['兴安', 'xingan', 'league', '兴安盟'],
      ['锡林郭勒', 'xilinguole', 'league', '锡林郭勒盟'],
      ['阿拉善', 'alashan', 'league', '阿拉善盟'],
    ],
  },
  {
    id: 'liaoning',
    name: '辽宁省',
    shortName: '辽宁',
    type: 'province',
    region: '东北',
    citySeeds: [
      ['沈阳', 'shenyang'],
      ['大连', 'dalian'],
      ['鞍山', 'anshan'],
      ['抚顺', 'fushun'],
      ['本溪', 'benxi'],
      ['丹东', 'dandong'],
      ['锦州', 'jinzhou'],
      ['营口', 'yingkou'],
      ['阜新', 'fuxin'],
      ['辽阳', 'liaoyang'],
      ['盘锦', 'panjin'],
      ['铁岭', 'tieling'],
      ['朝阳', 'chaoyang'],
      ['葫芦岛', 'huludao'],
    ],
  },
  {
    id: 'jilin',
    name: '吉林省',
    shortName: '吉林',
    type: 'province',
    region: '东北',
    citySeeds: [
      ['长春', 'changchun'],
      ['吉林', 'jilin'],
      ['四平', 'siping'],
      ['辽源', 'liaoyuan'],
      ['通化', 'tonghua'],
      ['白山', 'baishan'],
      ['松原', 'songyuan'],
      ['白城', 'baicheng'],
      ['延边', 'yanbian', 'autonomousPrefecture', '延边朝鲜族自治州'],
    ],
  },
  {
    id: 'heilongjiang',
    name: '黑龙江省',
    shortName: '黑龙江',
    type: 'province',
    region: '东北',
    citySeeds: [
      ['哈尔滨', 'haerbin'],
      ['齐齐哈尔', 'qiqihaer'],
      ['鸡西', 'jixi'],
      ['鹤岗', 'hegang'],
      ['双鸭山', 'shuangyashan'],
      ['大庆', 'daqing'],
      ['伊春', 'yichun'],
      ['佳木斯', 'jiamusi'],
      ['七台河', 'qitaihe'],
      ['牡丹江', 'mudanjiang'],
      ['黑河', 'heihe'],
      ['绥化', 'suihua'],
      ['大兴安岭', 'daxinganling', 'prefecture', '大兴安岭地区'],
    ],
  },
  {
    id: 'shanghai',
    name: '上海市',
    shortName: '上海',
    type: 'municipality',
    region: '华东',
  },
  {
    id: 'jiangsu',
    name: '江苏省',
    shortName: '江苏',
    type: 'province',
    region: '华东',
    citySeeds: [
      ['南京', 'nanjing'],
      ['无锡', 'wuxi'],
      ['徐州', 'xuzhou'],
      ['常州', 'changzhou'],
      ['苏州', 'suzhou'],
      ['南通', 'nantong'],
      ['连云港', 'lianyungang'],
      ['淮安', 'huaian'],
      ['盐城', 'yancheng'],
      ['扬州', 'yangzhou'],
      ['镇江', 'zhenjiang'],
      ['泰州', 'taizhou'],
      ['宿迁', 'suqian'],
    ],
  },
  {
    id: 'zhejiang',
    name: '浙江省',
    shortName: '浙江',
    type: 'province',
    region: '华东',
    citySeeds: [
      ['杭州', 'hangzhou'],
      ['宁波', 'ningbo'],
      ['温州', 'wenzhou'],
      ['嘉兴', 'jiaxing'],
      ['湖州', 'huzhou'],
      ['绍兴', 'shaoxing'],
      ['金华', 'jinhua'],
      ['衢州', 'quzhou'],
      ['舟山', 'zhoushan'],
      ['台州', 'taizhou'],
      ['丽水', 'lishui'],
    ],
  },
  {
    id: 'anhui',
    name: '安徽省',
    shortName: '安徽',
    type: 'province',
    region: '华东',
    citySeeds: [
      ['合肥', 'hefei'],
      ['芜湖', 'wuhu'],
      ['蚌埠', 'bengbu'],
      ['淮南', 'huainan'],
      ['马鞍山', 'maanshan'],
      ['淮北', 'huaibei'],
      ['铜陵', 'tongling'],
      ['安庆', 'anqing'],
      ['黄山', 'huangshan'],
      ['滁州', 'chuzhou'],
      ['阜阳', 'fuyang'],
      ['宿州', 'suzhou'],
      ['六安', 'luan'],
      ['亳州', 'bozhou'],
      ['池州', 'chizhou'],
      ['宣城', 'xuancheng'],
    ],
  },
  {
    id: 'fujian',
    name: '福建省',
    shortName: '福建',
    type: 'province',
    region: '华东',
    citySeeds: [
      ['福州', 'fuzhou'],
      ['厦门', 'xiamen'],
      ['莆田', 'putian'],
      ['三明', 'sanming'],
      ['泉州', 'quanzhou'],
      ['漳州', 'zhangzhou'],
      ['南平', 'nanping'],
      ['龙岩', 'longyan'],
      ['宁德', 'ningde'],
    ],
  },
  {
    id: 'jiangxi',
    name: '江西省',
    shortName: '江西',
    type: 'province',
    region: '华东',
    citySeeds: [
      ['南昌', 'nanchang'],
      ['景德镇', 'jingdezhen'],
      ['萍乡', 'pingxiang'],
      ['九江', 'jiujiang'],
      ['新余', 'xinyu'],
      ['鹰潭', 'yingtan'],
      ['赣州', 'ganzhou'],
      ['吉安', 'jian'],
      ['宜春', 'yichun'],
      ['抚州', 'fuzhou'],
      ['上饶', 'shangrao'],
    ],
  },
  {
    id: 'shandong',
    name: '山东省',
    shortName: '山东',
    type: 'province',
    region: '华东',
    citySeeds: [
      ['济南', 'jinan'],
      ['青岛', 'qingdao'],
      ['淄博', 'zibo'],
      ['枣庄', 'zaozhuang'],
      ['东营', 'dongying'],
      ['烟台', 'yantai'],
      ['潍坊', 'weifang'],
      ['济宁', 'jining'],
      ['泰安', 'taian'],
      ['威海', 'weihai'],
      ['日照', 'rizhao'],
      ['临沂', 'linyi'],
      ['德州', 'dezhou'],
      ['聊城', 'liaocheng'],
      ['滨州', 'binzhou'],
      ['菏泽', 'heze'],
    ],
  },
  {
    id: 'henan',
    name: '河南省',
    shortName: '河南',
    type: 'province',
    region: '华中',
    citySeeds: [
      ['郑州', 'zhengzhou'],
      ['开封', 'kaifeng'],
      ['洛阳', 'luoyang'],
      ['平顶山', 'pingdingshan'],
      ['安阳', 'anyang'],
      ['鹤壁', 'hebi'],
      ['新乡', 'xinxiang'],
      ['焦作', 'jiaozuo'],
      ['濮阳', 'puyang'],
      ['许昌', 'xuchang'],
      ['漯河', 'luohe'],
      ['三门峡', 'sanmenxia'],
      ['南阳', 'nanyang'],
      ['商丘', 'shangqiu'],
      ['信阳', 'xinyang'],
      ['周口', 'zhoukou'],
      ['驻马店', 'zhumadian'],
    ],
  },
  {
    id: 'hubei',
    name: '湖北省',
    shortName: '湖北',
    type: 'province',
    region: '华中',
    citySeeds: [
      ['武汉', 'wuhan'],
      ['黄石', 'huangshi'],
      ['十堰', 'shiyan'],
      ['宜昌', 'yichang'],
      ['襄阳', 'xiangyang'],
      ['鄂州', 'ezhou'],
      ['荆门', 'jingmen'],
      ['孝感', 'xiaogan'],
      ['荆州', 'jingzhou'],
      ['黄冈', 'huanggang'],
      ['咸宁', 'xianning'],
      ['随州', 'suizhou'],
      ['恩施', 'enshi', 'autonomousPrefecture', '恩施土家族苗族自治州'],
    ],
  },
  {
    id: 'hunan',
    name: '湖南省',
    shortName: '湖南',
    type: 'province',
    region: '华中',
    citySeeds: [
      ['长沙', 'changsha'],
      ['株洲', 'zhuzhou'],
      ['湘潭', 'xiangtan'],
      ['衡阳', 'hengyang'],
      ['邵阳', 'shaoyang'],
      ['岳阳', 'yueyang'],
      ['常德', 'changde'],
      ['张家界', 'zhangjiajie'],
      ['益阳', 'yiyang'],
      ['郴州', 'chenzhou'],
      ['永州', 'yongzhou'],
      ['怀化', 'huaihua'],
      ['娄底', 'loudi'],
      ['湘西', 'xiangxi', 'autonomousPrefecture', '湘西土家族苗族自治州'],
    ],
  },
  {
    id: 'guangdong',
    name: '广东省',
    shortName: '广东',
    type: 'province',
    region: '华南',
    citySeeds: [
      ['广州', 'guangzhou'],
      ['韶关', 'shaoguan'],
      ['深圳', 'shenzhen'],
      ['珠海', 'zhuhai'],
      ['汕头', 'shantou'],
      ['佛山', 'foshan'],
      ['江门', 'jiangmen'],
      ['湛江', 'zhanjiang'],
      ['茂名', 'maoming'],
      ['肇庆', 'zhaoqing'],
      ['惠州', 'huizhou'],
      ['梅州', 'meizhou'],
      ['汕尾', 'shanwei'],
      ['河源', 'heyuan'],
      ['阳江', 'yangjiang'],
      ['清远', 'qingyuan'],
      ['东莞', 'dongguan'],
      ['中山', 'zhongshan'],
      ['潮州', 'chaozhou'],
      ['揭阳', 'jieyang'],
      ['云浮', 'yunfu'],
    ],
  },
  {
    id: 'guangxi',
    name: '广西壮族自治区',
    shortName: '广西',
    type: 'autonomousRegion',
    region: '华南',
    citySeeds: [
      ['南宁', 'nanning'],
      ['柳州', 'liuzhou'],
      ['桂林', 'guilin'],
      ['梧州', 'wuzhou'],
      ['北海', 'beihai'],
      ['防城港', 'fangchenggang'],
      ['钦州', 'qinzhou'],
      ['贵港', 'guigang'],
      ['玉林', 'yulin'],
      ['百色', 'baise'],
      ['贺州', 'hezhou'],
      ['河池', 'hechi'],
      ['来宾', 'laibin'],
      ['崇左', 'chongzuo'],
    ],
  },
  {
    id: 'hainan',
    name: '海南省',
    shortName: '海南',
    type: 'province',
    region: '华南',
    citySeeds: [
      ['海口', 'haikou'],
      ['三亚', 'sanya'],
      ['三沙', 'sansha'],
      ['儋州', 'danzhou'],
    ],
  },
  {
    id: 'chongqing',
    name: '重庆市',
    shortName: '重庆',
    type: 'municipality',
    region: '西南',
  },
  {
    id: 'sichuan',
    name: '四川省',
    shortName: '四川',
    type: 'province',
    region: '西南',
    citySeeds: [
      ['成都', 'chengdu'],
      ['自贡', 'zigong'],
      ['攀枝花', 'panzhihua'],
      ['泸州', 'luzhou'],
      ['德阳', 'deyang'],
      ['绵阳', 'mianyang'],
      ['广元', 'guangyuan'],
      ['遂宁', 'suining'],
      ['内江', 'neijiang'],
      ['乐山', 'leshan'],
      ['南充', 'nanchong'],
      ['眉山', 'meishan'],
      ['宜宾', 'yibin'],
      ['广安', 'guangan'],
      ['达州', 'dazhou'],
      ['雅安', 'yaan'],
      ['巴中', 'bazhong'],
      ['资阳', 'ziyang'],
      ['阿坝', 'aba', 'autonomousPrefecture', '阿坝藏族羌族自治州'],
      ['甘孜', 'ganzi', 'autonomousPrefecture', '甘孜藏族自治州'],
      ['凉山', 'liangshan', 'autonomousPrefecture', '凉山彝族自治州'],
    ],
  },
  {
    id: 'guizhou',
    name: '贵州省',
    shortName: '贵州',
    type: 'province',
    region: '西南',
    citySeeds: [
      ['贵阳', 'guiyang'],
      ['六盘水', 'liupanshui'],
      ['遵义', 'zunyi'],
      ['安顺', 'anshun'],
      ['毕节', 'bijie'],
      ['铜仁', 'tongren'],
      ['黔西南', 'qianxinan', 'autonomousPrefecture', '黔西南布依族苗族自治州'],
      ['黔东南', 'qiandongnan', 'autonomousPrefecture', '黔东南苗族侗族自治州'],
      ['黔南', 'qiannan', 'autonomousPrefecture', '黔南布依族苗族自治州'],
    ],
  },
  {
    id: 'yunnan',
    name: '云南省',
    shortName: '云南',
    type: 'province',
    region: '西南',
    citySeeds: [
      ['昆明', 'kunming'],
      ['曲靖', 'qujing'],
      ['玉溪', 'yuxi'],
      ['保山', 'baoshan'],
      ['昭通', 'zhaotong'],
      ['丽江', 'lijiang'],
      ['普洱', 'puer'],
      ['临沧', 'lincang'],
      ['楚雄', 'chuxiong', 'autonomousPrefecture', '楚雄彝族自治州'],
      ['红河', 'honghe', 'autonomousPrefecture', '红河哈尼族彝族自治州'],
      ['文山', 'wenshan', 'autonomousPrefecture', '文山壮族苗族自治州'],
      ['西双版纳', 'xishuangbanna', 'autonomousPrefecture', '西双版纳傣族自治州'],
      ['大理', 'dali', 'autonomousPrefecture', '大理白族自治州'],
      ['德宏', 'dehong', 'autonomousPrefecture', '德宏傣族景颇族自治州'],
      ['怒江', 'nujiang', 'autonomousPrefecture', '怒江傈僳族自治州'],
      ['迪庆', 'diqing', 'autonomousPrefecture', '迪庆藏族自治州'],
    ],
  },
  {
    id: 'xizang',
    name: '西藏自治区',
    shortName: '西藏',
    type: 'autonomousRegion',
    region: '西南',
    citySeeds: [
      ['拉萨', 'lasa'],
      ['日喀则', 'rikaze'],
      ['昌都', 'changdu'],
      ['林芝', 'linzhi'],
      ['山南', 'shannan'],
      ['那曲', 'naqu'],
      ['阿里', 'ali', 'prefecture', '阿里地区'],
    ],
  },
  {
    id: 'shaanxi',
    name: '陕西省',
    shortName: '陕西',
    type: 'province',
    region: '西北',
    citySeeds: [
      ['西安', 'xian'],
      ['铜川', 'tongchuan'],
      ['宝鸡', 'baoji'],
      ['咸阳', 'xianyang'],
      ['渭南', 'weinan'],
      ['延安', 'yanan'],
      ['汉中', 'hanzhong'],
      ['榆林', 'yulin'],
      ['安康', 'ankang'],
      ['商洛', 'shangluo'],
    ],
  },
  {
    id: 'gansu',
    name: '甘肃省',
    shortName: '甘肃',
    type: 'province',
    region: '西北',
    citySeeds: [
      ['兰州', 'lanzhou'],
      ['嘉峪关', 'jiayuguan'],
      ['金昌', 'jinchang'],
      ['白银', 'baiyin'],
      ['天水', 'tianshui'],
      ['武威', 'wuwei'],
      ['张掖', 'zhangye'],
      ['平凉', 'pingliang'],
      ['酒泉', 'jiuquan'],
      ['庆阳', 'qingyang'],
      ['定西', 'dingxi'],
      ['陇南', 'longnan'],
      ['临夏', 'linxia', 'autonomousPrefecture', '临夏回族自治州'],
      ['甘南', 'gannan', 'autonomousPrefecture', '甘南藏族自治州'],
    ],
  },
  {
    id: 'qinghai',
    name: '青海省',
    shortName: '青海',
    type: 'province',
    region: '西北',
    citySeeds: [
      ['西宁', 'xining'],
      ['海东', 'haidong'],
      ['海北', 'haibei', 'autonomousPrefecture', '海北藏族自治州'],
      ['黄南', 'huangnan', 'autonomousPrefecture', '黄南藏族自治州'],
      ['海南', 'hainan', 'autonomousPrefecture', '海南藏族自治州'],
      ['果洛', 'guoluo', 'autonomousPrefecture', '果洛藏族自治州'],
      ['玉树', 'yushu', 'autonomousPrefecture', '玉树藏族自治州'],
      ['海西', 'haixi', 'autonomousPrefecture', '海西蒙古族藏族自治州'],
    ],
  },
  {
    id: 'ningxia',
    name: '宁夏回族自治区',
    shortName: '宁夏',
    type: 'autonomousRegion',
    region: '西北',
    citySeeds: [
      ['银川', 'yinchuan'],
      ['石嘴山', 'shizuishan'],
      ['吴忠', 'wuzhong'],
      ['固原', 'guyuan'],
      ['中卫', 'zhongwei'],
    ],
  },
  {
    id: 'xinjiang',
    name: '新疆维吾尔自治区',
    shortName: '新疆',
    type: 'autonomousRegion',
    region: '西北',
    citySeeds: [
      ['乌鲁木齐', 'wulumuqi'],
      ['克拉玛依', 'kelamayi'],
      ['吐鲁番', 'tulufan'],
      ['哈密', 'hami'],
      ['阿克苏', 'akesu', 'prefecture', '阿克苏地区'],
      ['喀什', 'kashi', 'prefecture', '喀什地区'],
      ['和田', 'hetian', 'prefecture', '和田地区'],
      ['塔城', 'tacheng', 'prefecture', '塔城地区'],
      ['阿勒泰', 'aletai', 'prefecture', '阿勒泰地区'],
      ['昌吉', 'changji', 'autonomousPrefecture', '昌吉回族自治州'],
      ['博尔塔拉', 'boertala', 'autonomousPrefecture', '博尔塔拉蒙古自治州'],
      ['巴音郭楞', 'bayinguoleng', 'autonomousPrefecture', '巴音郭楞蒙古自治州'],
      ['克孜勒苏', 'kezilesu', 'autonomousPrefecture', '克孜勒苏柯尔克孜自治州'],
      ['伊犁', 'yili', 'autonomousPrefecture', '伊犁哈萨克自治州'],
    ],
  },
  {
    id: 'hongkong',
    name: '香港特别行政区',
    shortName: '香港',
    type: 'specialAdministrativeRegion',
    region: '港澳台',
  },
  {
    id: 'macau',
    name: '澳门特别行政区',
    shortName: '澳门',
    type: 'specialAdministrativeRegion',
    region: '港澳台',
  },
  {
    id: 'taiwan',
    name: '台湾省',
    shortName: '台湾',
    type: 'province',
    region: '港澳台',
    citySeeds: [
      ['台北', 'taibei'],
      ['新北', 'xinbei'],
      ['桃园', 'taoyuan'],
      ['台中', 'taizhong'],
      ['台南', 'tainan'],
      ['高雄', 'gaoxiong'],
      ['基隆', 'jilong'],
      ['新竹', 'xinzhu'],
      ['嘉义', 'jiayi'],
    ],
  },
]

/** 34 个省级行政区（含城市/地级项）：由种子展开并自动补齐 id、全称、kind、order 与 hot 标记 */
export const provinces: Province[] = PROVINCE_SEEDS.map((seed, index) => buildProvince(seed, index + 1))
